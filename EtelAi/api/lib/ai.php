<?php
// ETEL AI - calls to the outside AI company, key rotation and cooldowns. ASCII only.
require_once __DIR__ . '/tools.php';
require_once __DIR__ . '/limits.php';

// Counts what one round used. Without a number from the company it is estimated from the size.
function etelai_count_usage($in, $out, $sentBytes, $gotBytes) {
    if ($in === null) { $in = (int) ceil($sentBytes / 4); }
    if ($out === null) { $out = (int) ceil($gotBytes / 4); }
    etelai_tokens_add(etelai_db(), $in + $out);
    $u = isset($GLOBALS['etelai_last_usage']) ? $GLOBALS['etelai_last_usage'] : array('in' => 0, 'out' => 0);
    $GLOBALS['etelai_last_usage'] = array('in' => $u['in'] + $in, 'out' => $u['out'] + $out);
}

function etelai_stop_if_spent() {
    if (etelai_total_reached(etelai_db())) {
        etelai_fail(etelai_limit_text('total', false), 429);
    }
}

function etelai_post_ai($url, $headers, $body) {
    $ctx = stream_context_create(array('http' => array(
        'method' => 'POST', 'header' => $headers, 'content' => $body, 'timeout' => 60, 'ignore_errors' => true,
    )));
    return @file_get_contents($url, false, $ctx);
}

function etelai_call_ollama($modelName, $messages) {
    etelai_stop_if_spent();
    $body = json_encode(array('model' => $modelName, 'messages' => $messages, 'stream' => false, 'options' => array('num_predict' => 400)));
    $resp = etelai_post_ai(OLLAMA_URL . '/api/chat', "Content-Type: application/json\r\n", $body);
    $d = $resp === false ? null : json_decode($resp, true);
    if (!isset($d['message']['content'])) { throw new Exception('The local AI service did not answer.'); }
    etelai_count_usage(null, null, strlen($body), strlen($resp));
    return $d['message']['content'];
}

function etelai_call_gemini($modelName, $apiKey, $apiBase, $messages, $tools = null, $toolExtra = array(), $member = null) {
    if ($apiKey === '') { throw new Exception('This Gemini key is empty.'); }
    $base = $apiBase !== '' ? rtrim($apiBase, '/') : 'https://generativelanguage.googleapis.com/v1beta';
    $systemText = '';
    $contents = array();
    foreach ($messages as $m) {
        if ($m['role'] === 'system') { $systemText = $m['content']; continue; }
        $contents[] = array('role' => $m['role'] === 'assistant' ? 'model' : 'user', 'parts' => array(array('text' => $m['content'])));
    }
    // A few rounds: a tool call, maybe a second one, then the reply.
    for ($round = 0; $round < 4; $round++) {
        etelai_stop_if_spent();
        $payload = array('contents' => $contents, 'generationConfig' => array('maxOutputTokens' => 1024, 'temperature' => 0.6));
        if ($systemText !== '') { $payload['systemInstruction'] = array('parts' => array(array('text' => $systemText))); }
        if ($tools) { $payload['tools'] = $tools; }
        $body = json_encode($payload);
        // The key goes in a header, not in the address, so it does not show in logs.
        $resp = etelai_post_ai($base . '/models/' . rawurlencode($modelName) . ':generateContent',
            "Content-Type: application/json\r\nx-goog-api-key: " . $apiKey . "\r\n", $body);
        if ($resp === false) { throw new Exception('Could not reach Gemini API.'); }
        $decoded = json_decode($resp, true);
        $parts = isset($decoded['candidates'][0]['content']['parts']) ? $decoded['candidates'][0]['content']['parts'] : null;
        if ($parts === null) {
            throw new Exception(isset($decoded['error']['message']) ? $decoded['error']['message'] : 'Gemini returned an unexpected response.');
        }
        etelai_count_usage(
            isset($decoded['usageMetadata']['promptTokenCount']) ? (int) $decoded['usageMetadata']['promptTokenCount'] : null,
            isset($decoded['usageMetadata']['candidatesTokenCount']) ? (int) $decoded['usageMetadata']['candidatesTokenCount'] : null,
            strlen($body), strlen($resp));
        $call = null; $signature = null; $text = null;
        foreach ($parts as $p) {
            if (isset($p['functionCall'])) {
                $call = $p['functionCall'];
                if (isset($p['thoughtSignature'])) { $signature = $p['thoughtSignature']; }
            }
            if (isset($p['text'])) { $text = $p['text']; }
        }
        if (!$call) { return $text !== null ? $text : 'Sorry, I could not come up with a reply that time.'; }
        $name = isset($call['name']) ? $call['name'] : '';
        $args = isset($call['args']) && is_array($call['args']) ? $call['args'] : array();
        $result = etelai_run_tool($name, $args, $toolExtra, $member);
        // Gemini needs thoughtSignature back on the same part.
        if (isset($call['args']) && $call['args'] === array()) { $call['args'] = new stdClass(); }
        $part = array('functionCall' => $call);
        if ($signature !== null) { $part['thoughtSignature'] = $signature; }
        $contents[] = array('role' => 'model', 'parts' => array($part));
        $contents[] = array('role' => 'user', 'parts' => array(array('functionResponse' => array('name' => $name, 'response' => $result))));
    }
    return 'I did not get a final answer in time. Please try again.';
}

// Some OpenAI-compatible proxies (OmniRoute confirmed) stream Server-Sent
// Events - "data: {...}" lines ending in "data: [DONE]" - even when the
// request explicitly sends "stream": false. Reconstructs the normal
// single {choices:[{message:{...}}]} shape from those chunks (including
// best-effort reassembly of streamed tool_calls, which arrive as
// per-index name/arguments fragments across multiple chunks) so the
// rest of this function doesn't need to know or care whether the
// response arrived as one object or a stream.
function etelai_reconstruct_from_sse($raw) {
    $content = '';
    $toolCallsByIndex = array();
    $usage = null;
    $lines = preg_split('/\r\n|\r|\n/', $raw);
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || strpos($line, 'data:') !== 0) continue; // skip blanks + ": comment" lines
        $payload = trim(substr($line, 5));
        if ($payload === '[DONE]') continue;
        $chunk = json_decode($payload, true);
        if (!is_array($chunk)) continue;
        if (isset($chunk['usage'])) $usage = $chunk['usage'];
        $delta = isset($chunk['choices'][0]['delta']) ? $chunk['choices'][0]['delta'] : array();
        if (isset($delta['content'])) $content .= $delta['content'];
        if (isset($delta['tool_calls']) && is_array($delta['tool_calls'])) {
            foreach ($delta['tool_calls'] as $tc) {
                $i = isset($tc['index']) ? $tc['index'] : 0;
                if (!isset($toolCallsByIndex[$i])) {
                    $toolCallsByIndex[$i] = array('id' => isset($tc['id']) ? $tc['id'] : ('call_' . $i), 'type' => 'function', 'function' => array('name' => '', 'arguments' => ''));
                }
                if (isset($tc['id'])) $toolCallsByIndex[$i]['id'] = $tc['id'];
                if (isset($tc['function']['name'])) $toolCallsByIndex[$i]['function']['name'] .= $tc['function']['name'];
                if (isset($tc['function']['arguments'])) $toolCallsByIndex[$i]['function']['arguments'] .= $tc['function']['arguments'];
            }
        }
    }
    $message = array('role' => 'assistant', 'content' => $content !== '' ? $content : null);
    if (!empty($toolCallsByIndex)) {
        ksort($toolCallsByIndex);
        $message['tool_calls'] = array_values($toolCallsByIndex);
    }
    $out = array('choices' => array(array('message' => $message)));
    if ($usage) $out['usage'] = $usage;
    return $out;
}

function etelai_call_kimi($modelName, $apiKey, $apiBase, $messages, $tools = null, $toolExtra = array(), $providerLabel = 'Kimi', $member = null) {
    if ($apiKey === '') { throw new Exception("This $providerLabel key is empty."); }
    $base = $apiBase !== '' ? rtrim($apiBase, '/') : 'https://api.moonshot.ai/v1';
    $openaiTools = etelai_tools_to_openai_format($tools);
    $msgs = $messages;
    for ($round = 0; $round < 4; $round++) {
        etelai_stop_if_spent();
        $payload = array('model' => $modelName, 'messages' => $msgs, 'temperature' => 0.6, 'max_tokens' => 1024);
        if ($openaiTools) { $payload['tools'] = $openaiTools; }
        $body = json_encode($payload);
        $resp = etelai_post_ai($base . '/chat/completions',
            "Content-Type: application/json\r\nAuthorization: Bearer " . $apiKey . "\r\n", $body);
        if ($resp === false) { throw new Exception("Could not reach $providerLabel API (tried: $base)."); }
        $decoded = json_decode($resp, true);
        if ((!is_array($decoded) || !isset($decoded['choices'][0])) && strpos($resp, 'data:') !== false) {
            $decoded = etelai_reconstruct_from_sse($resp);
        }
        if (!isset($decoded['choices'][0]['message'])) {
            throw new Exception(isset($decoded['error']['message']) ? $decoded['error']['message'] : "$providerLabel returned an unexpected response.");
        }
        etelai_count_usage(
            isset($decoded['usage']['prompt_tokens']) ? (int) $decoded['usage']['prompt_tokens'] : null,
            isset($decoded['usage']['completion_tokens']) ? (int) $decoded['usage']['completion_tokens'] : null,
            strlen($body), strlen($resp));
        $msg = $decoded['choices'][0]['message'];
        $calls = isset($msg['tool_calls']) && is_array($msg['tool_calls']) ? $msg['tool_calls'] : null;
        if (!$calls) {
            return isset($msg['content']) ? $msg['content'] : 'Sorry, I could not come up with a reply that time.';
        }
        $msgs[] = array('role' => 'assistant', 'content' => null, 'tool_calls' => $calls);
        foreach (array_slice($calls, 0, 4) as $i => $tc) {
            $name = isset($tc['function']['name']) ? $tc['function']['name'] : '';
            $args = isset($tc['function']['arguments']) ? json_decode($tc['function']['arguments'], true) : null;
            $result = etelai_run_tool($name, is_array($args) ? $args : array(), $toolExtra, $member);
            $msgs[] = array('role' => 'tool', 'tool_call_id' => isset($tc['id']) ? $tc['id'] : '', 'content' => json_encode($result));
        }
        // Every tool call needs an answer, also the ones over the limit of 4.
        foreach (array_slice($calls, 4) as $tc) {
            $msgs[] = array('role' => 'tool', 'tool_call_id' => isset($tc['id']) ? $tc['id'] : '', 'content' => '{"error":"too many"}');
        }
    }
    return 'I did not get a final answer in time. Please try again.';
}

// Recognizes the common ways a provider says "this key is out of quota /
// credit / rate-limited" across Gemini and OpenAI-compatible (Kimi)
// error text, so a bad key gets a long cooldown (quotas usually reset
// daily/monthly) while a genuine outage or network hiccup only gets a
// short one and gets retried again soon.
function etelai_is_quota_error($msg) {
    $msg = strtolower($msg);
    $signals = array('quota', 'insufficient balance', 'rate limit', 'resource_exhausted',
                      'exceeded', 'billing', 'suspended', '429');
    foreach ($signals as $s) {
        if (strpos($msg, $s) !== false) return true;
    }
    return false;
}

// Tries every enabled, not-in-cooldown key for one provider in order,
// saving cooldowns and errors as it goes so the
// admin dashboard shows real, current status. Returns the reply on the
// first key that works; throws if every key for this provider failed
// (letting the caller fall through to the next provider entirely).
// The generic OpenAI-compatible caller (etelai_call_kimi) defaults an
// empty base URL to Moonshot's endpoint - correct for Kimi, wrong for
// any other provider sharing that same caller if an admin ever leaves
// the base field blank when adding a key. Known providers get their
// real default here instead of silently inheriting Kimi's; anything
// else (a genuinely custom OpenAI-compatible endpoint, e.g. OmniRoute)
// has no safe default and must have its base URL set explicitly.
function etelai_provider_default_base($providerId) {
    if ($providerId === 'openrouter') return 'https://openrouter.ai/api/v1';
    return '';
}

// $preferredTag lets a caller ask "try a key tagged for this task first"
// (e.g. a key tagged 'coding' for the Debugger/Code Generator/Code
// Reviewer/SQL Generator skills) without making a tag a hard
// requirement - untagged keys, and keys with a different tag, are
// still tried afterward in their normal order if no tagged key works
// or none exists. This is what lets one provider (e.g. OpenRouter)
// host several free models, each suited to a different kind of task,
// instead of picking one model for everything.
function etelai_try_provider_keys(&$providersCfg, $providerId, $messages, $tools, $toolExtra, $preferredTag = null, $member = null) {
    $now = time();
    $lastError = null;
    $anyTried = false;

    foreach ($providersCfg['providers'] as &$prov) {
        if ($prov['id'] !== $providerId) continue;
        // $orderedKeys only aliases $prov['keys'] directly when no
        // reordering is needed. Aliasing it with =& and THEN reassigning
        // it to a fresh array() (the old code here) doesn't just repoint
        // $orderedKeys - because =& makes them the same underlying
        // variable, that reassignment also wipes $prov['keys'] itself to
        // an empty array, and the rebuild loop right after then reads
        // from (and reference-appends into) that now-emptied, still-
        // aliased array - producing extra corrupted null entries instead
        // of the real keys. This is what caused "No enabled, available
        // keys" even when every key was actually enabled and uncooled.
        if ($preferredTag !== null && $preferredTag !== '') {
            $tagged = array();
            $untagged = array();
            foreach ($prov['keys'] as $idx => $k) {
                if (isset($k['tag']) && $k['tag'] === $preferredTag) $tagged[] = $idx;
                else $untagged[] = $idx;
            }
            $orderedIdx = array_merge($tagged, $untagged);
            $orderedKeys = array();
            foreach ($orderedIdx as $idx) $orderedKeys[] = &$prov['keys'][$idx];
        } else {
            $orderedKeys = &$prov['keys'];
        }
        foreach ($orderedKeys as &$k) {
            if (empty($k['enabled'])) continue;
            if (!empty($k['cooldown_until']) && strtotime($k['cooldown_until']) > $now) continue;
            $anyTried = true;
            $keyId = $k['id'];
            try {
                $keyBase = !empty($k['base']) ? $k['base'] : etelai_provider_default_base($providerId);
                $reply = ($providerId === 'gemini')
                    ? etelai_call_gemini($k['model'], $k['key'], $keyBase, $messages, $tools, $toolExtra, $member)
                    : etelai_call_kimi($k['model'], $k['key'], $keyBase, $messages, $tools, $toolExtra, $prov['name'], $member);
                // Success - clear any past trouble on this key. Targeted
                // update against a FRESH read of the file (see
                // etelai_update_key_status below) so this can never
                // clobber a model/label edit made via the admin UI in
                // between this request starting and finishing - this
                // was silently reverting model changes before.
                etelai_update_key_status($providerId, $keyId, array(
                    'cooldown_until' => null, 'last_error' => null, 'last_used' => gmdate('Y-m-d H:i:s'),
                ));
                return $reply;
            } catch (Exception $e) {
                $lastError = $e->getMessage();
                $isQuota = etelai_is_quota_error($lastError);
                // Quota/billing errors: long cooldown (24h) since free
                // tiers typically reset daily and hammering it every
                // request wastes calls for nothing. Anything else
                // (network blip, bad response): short cooldown (5 min)
                // since it might just be transient.
                $cooldownSeconds = $isQuota ? 86400 : 300;
                etelai_update_key_status($providerId, $keyId, array(
                    'cooldown_until' => gmdate('Y-m-d H:i:s', $now + $cooldownSeconds), 'last_error' => $lastError,
                ));
                error_log('[ETEL AI] ' . $providerId . ' key "' . $k['label'] . '" failed (' . ($isQuota ? 'quota' : 'error') . '): ' . $lastError);
            }
        }
        unset($k);
    }
    unset($prov);

    if (!$anyTried) throw new Exception('No enabled, available keys for ' . $providerId . '.');
    throw new Exception($lastError ?: ('All ' . $providerId . ' keys failed.'));
}

// Reads the saved settings again and changes only these fields of one key.
function etelai_update_key_status($providerId, $keyId, $fields) {
    $cfg = etelai_providers_load();
    foreach ($cfg['providers'] as &$p) {
        if ($p['id'] !== $providerId) { continue; }
        foreach ($p['keys'] as &$k) {
            if ($k['id'] !== $keyId) { continue; }
            foreach ($fields as $fk => $fv) { $k[$fk] = $fv; }
            break;
        }
        unset($k);
        break;
    }
    unset($p);
    etelai_providers_save($cfg);
}

function etelai_active_provider($cfg) {
    $byId = array();
    foreach ($cfg['providers'] as $p) { $byId[$p['id']] = $p; }
    foreach ((isset($cfg['priority']) ? $cfg['priority'] : array()) as $id) {
        if (isset($byId[$id]) && !empty($byId[$id]['enabled'])) { return $byId[$id]; }
    }
    foreach ($cfg['providers'] as $p) {
        if (!empty($p['enabled'])) { return $p; }
    }
    return null;
}

// Automatic task-based routing between whichever providers are enabled.
// Gemini is the one with a proven, working tool-calling loop (see
// etelai_call_gemini) - anything that smells transactional (booking,
// ordering, checking/cancelling a ride or order) goes there so the real
// actions keep working reliably. Everything else (advice, explanations,
// general conversation) goes to Kimi K2 when it's on, since it's the
// stronger general-reasoning model and doesn't need to touch any tool.
// Falls back to plain priority order if only one provider is enabled,
// or if neither Gemini nor Kimi is available at all.
function etelai_pick_provider($cfg, $message) {
    $byId = array();
    foreach ($cfg['providers'] as $p) $byId[$p['id']] = $p;
    $geminiOn = isset($byId['gemini']) && !empty($byId['gemini']['enabled']);
    $kimiOn   = isset($byId['kimi'])   && !empty($byId['kimi']['enabled']);

    if ($geminiOn && $kimiOn) {
        $transactional = '/\b(book|cancel|order|track|status|quote|place an? order|ride|deliver|where is my|how much is my|confirm)\b|(\x{1261}\x{12AD}|\x{1275}\x{12D5}\x{12DB}\x{12DD}|\x{12AB}\x{1295}\x{1235}\x{120D}|\x{12CD}\x{1230}\x{12F5}\x{120D}\x{129D}|\x{12A0}\x{12D8}\x{12DD}|\x{130D}\x{12DB}\x{120D}\x{129D}|\x{1273}\x{12AD}\x{1232}|\x{1218}\x{12AA}\x{1293})/iu';
        if (preg_match($transactional, $message)) return $byId['gemini'];
        return $byId['kimi'];
    }
    return etelai_active_provider($cfg);
}
