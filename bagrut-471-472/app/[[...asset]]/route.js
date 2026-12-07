import { createServerClient } from "@supabase/ssr";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".webp": "image/webp",
};

function response(body, status = 200, contentType = "text/plain; charset=utf-8") {
  return new NextResponse(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function redirect(path) {
  const result = response(null, 303);
  result.headers.set("Location", path);
  return result;
}

function auth(request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  const pendingCookies = new Map();
  const client = createServerClient(url, key, {
    cookieOptions: {
      name: "kidodo-bagrut-auth",
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        for (const cookie of cookies) {
          pendingCookies.set(cookie.name, cookie);
          request.cookies.set(cookie.name, cookie.value);
        }
      },
    },
  });
  return {
    client,
    finish(result) {
      for (const { name, value, options } of pendingCookies.values()) {
        result.cookies.set(name, value, options);
      }
      return result;
    },
  };
}

function loginPage(error = false) {
  return response(`<!doctype html>
<html lang="he" dir="rtl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>כניסה לתרגול בגרות | Kidodo</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #ebe6ff; color: #27243c; font: 1rem system-ui; }
  main { box-sizing: border-box; width: min(92%, 420px); padding: 2rem; background: white; border-radius: 1.5rem; }
  form, label { display: grid; gap: .6rem; }
  form { gap: 1rem; }
  input, button { border-radius: .7rem; padding: .75rem; font: inherit; }
  input { border: 1px solid #a6a0bd; }
  button { border: 0; color: white; background: #51419b; cursor: pointer; }
</style>
<main>
  <h1>תרגול בגרות 471/472</h1>
  ${error ? '<p role="alert">הכניסה לא הצליחה. בדקו את פרטי החשבון ונסו שוב.</p>' : ''}
  <form method="post" action="/login">
    <label>דוא״ל<input name="email" type="email" autocomplete="username" dir="ltr" required></label>
    <label>סיסמה<input name="password" type="password" autocomplete="current-password" dir="ltr" required></label>
    <button>כניסה</button>
  </form>
</main>
</html>`, 200, mimeTypes[".html"]);
}

export async function GET(request, { params }) {
  const { asset = [] } = await params;
  if (asset.length === 1 && asset[0] === "login") {
    return loginPage(request.nextUrl.searchParams.has("error"));
  }
  const filename = asset[0] ?? "index.html";
  const contentType = mimeTypes[extname(filename)];
  if (asset.length > 1 || !/^[\w.-]+$/.test(filename) || !contentType) {
    return response("Not found", 404);
  }

  const session = auth(request);
  if (!session) return response("מערכת הכניסה עדיין לא הוגדרה", 503);
  const { data: { user } } = await session.client.auth.getUser();
  if (!user) return session.finish(redirect("/login"));

  try {
    const file = await readFile(join(process.cwd(), "dist", filename));
    return session.finish(response(file, 200, contentType));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return session.finish(response("Not found", 404));
  }
}

export async function POST(request, { params }) {
  const { asset = [] } = await params;
  if (asset.length !== 1 || asset[0] !== "login") return response("Not found", 404);
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return response("Forbidden", 403);
  }
  const session = auth(request);
  if (!session) return response("מערכת הכניסה עדיין לא הוגדרה", 503);
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return response("Unsupported media type", 415);
  }
  const form = await request.formData();
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return redirect("/login?error=1");
  }

  const { error } = await session.client.auth.signInWithPassword({ email: email.trim(), password });
  return session.finish(redirect(error ? "/login?error=1" : "/"));
}
