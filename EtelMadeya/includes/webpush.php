<?php
/* Etel Madeya - Web Push (RFC 8291 and RFC 8292), the same code as delivery/api/webpush.php. Madeya has its own copy
   because it is uploaded and runs on its own. Plain ASCII. */

function madeya_push_b64url_decode($s) {
    $s = strtr($s, '-_', '+/');
    $pad = strlen($s) % 4;
    if ($pad) $s .= str_repeat('=', 4 - $pad);
    return base64_decode($s);
}

function madeya_push_b64url_encode($bin) {
    return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
}

function madeya_push_pubkey_from_raw($rawPoint) {
    if (strlen($rawPoint) !== 65 || ord($rawPoint[0]) !== 0x04) return false;
    $derPrefix = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200');
    $der = $derPrefix . $rawPoint;
    $pem = "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END PUBLIC KEY-----\n";
    $key = openssl_pkey_get_public($pem);
    return $key ?: false;
}

function madeya_push_der_sig_to_raw($der, $keySizeBytes = 32) {
    $offset = 0;
    if (ord($der[$offset++]) !== 0x30) return false; // SEQUENCE
    $seqLen = ord($der[$offset++]);
    if ($seqLen & 0x80) { $n = $seqLen & 0x7f; $offset += $n; } // skip long-form length bytes (unused at this size but handled for safety)

    $readInt = function($der, &$offset) {
        if (ord($der[$offset++]) !== 0x02) return false; // INTEGER
        $len = ord($der[$offset++]);
        $bytes = substr($der, $offset, $len);
        $offset += $len;
        // Strip a single leading 0x00 sign-guard byte if present
        if (strlen($bytes) > 0 && ord($bytes[0]) === 0x00) $bytes = substr($bytes, 1);
        return $bytes;
    };
    $r = $readInt($der, $offset);
    $s = $readInt($der, $offset);
    if ($r === false || $s === false) return false;
    $r = str_pad($r, $keySizeBytes, "\x00", STR_PAD_LEFT);
    $s = str_pad($s, $keySizeBytes, "\x00", STR_PAD_LEFT);
    return $r . $s;
}

function madeya_push_vapid_header($endpoint, $vapidPrivatePem, $vapidPublicKeyB64, $subject) {
    static $cache = array();
    $parts = parse_url($endpoint);
    if (!$parts || empty($parts['scheme']) || empty($parts['host'])) return false;
    $aud = $parts['scheme'] . '://' . $parts['host'];
    $cacheKey = $aud;
    if (isset($cache[$cacheKey])) return $cache[$cacheKey];

    $header  = madeya_push_b64url_encode(json_encode(array('typ' => 'JWT', 'alg' => 'ES256')));
    $payload = madeya_push_b64url_encode(json_encode(array(
        'aud' => $aud,
        'exp' => time() + 12 * 3600,
        'sub' => $subject,
    )));
    $signingInput = $header . '.' . $payload;

    $privKey = openssl_pkey_get_private($vapidPrivatePem);
    if (!$privKey) return false;
    $ok = openssl_sign($signingInput, $derSignature, $privKey, OPENSSL_ALGO_SHA256);
    if (!$ok) return false;
    $rawSig = madeya_push_der_sig_to_raw($derSignature);
    if ($rawSig === false) return false;
    $jwt = $signingInput . '.' . madeya_push_b64url_encode($rawSig);

    $result = array(
        'Authorization' => 'vapid t=' . $jwt . ', k=' . $vapidPublicKeyB64,
    );
    $cache[$cacheKey] = $result;
    return $result;
}

function madeya_push_encrypt($payloadPlain, $p256dhB64, $authB64) {
    $uaPublicRaw = madeya_push_b64url_decode($p256dhB64);
    $authSecret  = madeya_push_b64url_decode($authB64);
    if (strlen($uaPublicRaw) !== 65 || strlen($authSecret) !== 16) return false;

    $uaPublicKey = madeya_push_pubkey_from_raw($uaPublicRaw);
    if (!$uaPublicKey) return false;

    // Fresh ephemeral P-256 key pair for this message only (per RFC 8291 -
    // the application server's ECDH key pair can be discarded right after).
    $asKeyRes = openssl_pkey_new(array('curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC));
    if (!$asKeyRes) return false;
    $asDetails = openssl_pkey_get_details($asKeyRes);
    $asX = str_pad($asDetails['ec']['x'], 32, "\x00", STR_PAD_LEFT);
    $asY = str_pad($asDetails['ec']['y'], 32, "\x00", STR_PAD_LEFT);
    $asPublicRaw = "\x04" . $asX . $asY;

    $sharedSecret = openssl_pkey_derive($uaPublicKey, $asKeyRes, 32);
    if ($sharedSecret === false) return false;

    // -- Combine ECDH + auth secrets (RFC 8291 section 3.3) --
    $keyInfo = "WebPush: info" . "\x00" . $uaPublicRaw . $asPublicRaw;
    $ikm = hash_hkdf('sha256', $sharedSecret, 32, $keyInfo, $authSecret);

    // -- RFC 8188 content-encryption key/nonce derivation --
    $salt = openssl_random_pseudo_bytes(16);
    $cekInfo   = "Content-Encoding: aes128gcm" . "\x00";
    $nonceInfo = "Content-Encoding: nonce" . "\x00";
    $cek   = hash_hkdf('sha256', $ikm, 16, $cekInfo, $salt);
    $nonce = hash_hkdf('sha256', $ikm, 12, $nonceInfo, $salt);

    // -- Single-record aes128gcm body: header || ciphertext --
    $rs = 4096;
    $header = $salt . pack('N', $rs) . chr(strlen($asPublicRaw)) . $asPublicRaw;
    $padded = $payloadPlain . "\x02"; // padding delimiter, no extra padding needed at this size
    $tag = '';
    $ciphertext = openssl_encrypt($padded, 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);
    if ($ciphertext === false) return false;

    return $header . $ciphertext . $tag;
}

function madeya_push_endpoint_allowed($endpoint) {
    $p = parse_url((string)$endpoint);
    if (!is_array($p) || empty($p['scheme']) || strtolower($p['scheme']) !== 'https' || empty($p['host'])) return false;
    if (!empty($p['user']) || !empty($p['pass'])) return false;
    if (!empty($p['port']) && intval($p['port']) !== 443) return false;
    $host = strtolower($p['host']);
    $suffixes = array('fcm.googleapis.com', 'android.googleapis.com', 'push.services.mozilla.com',
                      'push.apple.com', 'notify.windows.com');
    foreach ($suffixes as $sfx) {
        if ($host === $sfx || substr($host, -strlen('.' . $sfx)) === '.' . $sfx) return true;
    }
    return false;
}
