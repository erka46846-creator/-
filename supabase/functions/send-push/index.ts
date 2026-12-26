// Supabase Edge Function: send-push
// Sends Web Push notifications (even when the phone is locked or app is closed).
// Required Supabase Secrets:
//   VAPID_PUBLIC_KEY
//   VAPID_PRIVATE_KEY
//   VAPID_SUBJECT (optional, defaults to mailto:erka46846@gmail.com)
// Automatically provided by Supabase:
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY

import {createClient} from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function safeRelativeUrl(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '/';
  return s.startsWith('/') ? s.slice(0, 200) : '/';
}

function safeText(raw: unknown, fallback: string, maxLen: number): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return (s || fallback).slice(0, maxLen);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {headers: CORS_HEADERS});
  }
  if (req.method !== 'POST') {
    return jsonResponse({error: 'method_not_allowed'}, 405);
  }

  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') || '';
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') || '';
  const vapidSubject =
    Deno.env.get('VAPID_SUBJECT') || 'mailto:erka46846@gmail.com';
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

  if (!vapidPublicKey || !vapidPrivateKey) {
    return jsonResponse({error: 'vapid_not_configured'}, 503);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({error: 'invalid_json'}, 400);
  }

  const action = typeof body.action === 'string' ? body.action : 'send';

  if (action === 'get_public_key') {
    return jsonResponse({publicKey: vapidPublicKey});
  }

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({error: 'supabase_env_missing'}, 500);
  }

  const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  if (!userId || !token) {
    return jsonResponse({error: 'unauthorized'}, 401);
  }

  const adminSb = createClient(supabaseUrl, serviceRoleKey, {
    auth: {persistSession: false, autoRefreshToken: false},
  });

  // Verify caller session using the app's existing authenticated RPC
  const {data: dash, error: dashErr} = await adminSb.rpc('get_my_dashboard', {
    p_user_id: userId,
    p_token: token,
  });
  if (dashErr || !dash || dash.error || !dash.profile) {
    return jsonResponse({error: 'unauthorized'}, 401);
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  let targetIds: string[] = [];
  let title = '⚡ Цахилгаан Залуус';
  let message = 'Шинэ мэдэгдэл ирлээ.';
  let url = '/';
  let tag = 'tz-push';

  if (action === 'test') {
    targetIds = [userId];
    title = '🔔 Түгжээтэй дэлгэцийн тест';
    message = 'Таны утсанд түгжээтэй үед ч мэдэгдэл амжилттай ирэхээр боллоо!';
    url = '/?tab=jobs';
    tag = 'tz-push-test';
  } else {
    const rawTargets = Array.isArray(body.targetUserIds)
      ? body.targetUserIds
      : [];
    targetIds = Array.from(
      new Set(
        rawTargets
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id) => id.trim())
          .filter((id) => id !== userId)
          .slice(0, 20),
      ),
    );
    if (!targetIds.length) {
      return jsonResponse({sent: 0, failed: 0, cleaned: 0});
    }
    title = safeText(body.title, title, 90);
    message = safeText(body.body, message, 220);
    url = safeRelativeUrl(body.url);
    tag = safeText(body.tag, 'tz-push', 48);
  }

  const {data: subs, error: subsErr} = await adminSb
    .from('tz_push_subscriptions')
    .select('endpoint, subscription')
    .in('user_id', targetIds);

  if (subsErr) {
    return jsonResponse({error: 'db_query_failed'}, 500);
  }

  if (!subs || subs.length === 0) {
    return jsonResponse({sent: 0, failed: 0, cleaned: 0});
  }

  const payload = JSON.stringify({title, body: message, url, tag});
  let sent = 0;
  let failed = 0;
  const expiredEndpoints: string[] = [];

  await Promise.all(
    subs.map(async (row) => {
      try {
        await webpush.sendNotification(
          row.subscription as webpush.PushSubscription,
          payload,
          {TTL: 60 * 60 * 24, urgency: 'high'},
        );
        sent++;
      } catch (err: unknown) {
        failed++;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as {statusCode?: unknown}).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.push(String(row.endpoint));
        }
      }
    }),
  );

  if (expiredEndpoints.length > 0) {
    await adminSb
      .from('tz_push_subscriptions')
      .delete()
      .in('endpoint', expiredEndpoints);
  }

  return jsonResponse({sent, failed, cleaned: expiredEndpoints.length});
});
