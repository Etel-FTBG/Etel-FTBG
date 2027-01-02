<?php
// sg_self_register is CLOSED (Dagi, 2 Jan 2027): every shop owner must have an Etel-ID first. The owner signs in with it and applies with
// work_apply_business. The address stays so that an old page gets a clear answer. Shops registered earlier keep their phone + password. ASCII only.
if (!defined('APP_VER')) { http_response_code(403); exit; }
fail('Create your Etel-ID first, then sign in with it to register your business.', 403);
