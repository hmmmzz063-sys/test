import { NextResponse } from "next/server";

type Priority = "Rendah" | "Normal" | "Tinggi";

type Todo = {
  id: string;
  title: string;
  priority: Priority;
  completed: boolean;
  createdAt: number;
};

const priorities: Priority[] = ["Rendah", "Normal", "Tinggi"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTodo(value: unknown): value is Todo {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 300 &&
    typeof value.priority === "string" &&
    priorities.includes(value.priority as Priority) &&
    typeof value.completed === "boolean" &&
    typeof value.createdAt === "number" &&
    Number.isFinite(value.createdAt)
  );
}

async function forwardToAppsScript(payload: Record<string, unknown>) {
  const url = process.env.APPS_SCRIPT_URL;
  const token = process.env.APPS_SCRIPT_TOKEN;

  if (!url || !token) {
    return NextResponse.json(
      { error: "Integrasi spreadsheet belum dikonfigurasi di server." },
      { status: 503 },
    );
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, token }),
      cache: "no-store",
    });
    const result: unknown = await response.json();

    if (!response.ok || !isRecord(result) || result.ok !== true) {
      const message =
        isRecord(result) && typeof result.error === "string"
          ? result.error
          : "Apps Script tidak memberikan respons yang valid.";
      console.error("Apps Script request failed:", message);
      return NextResponse.json(
        { error: "Gagal mengakses spreadsheet. Periksa deployment Apps Script." },
        { status: 502 },
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Tidak dapat menghubungi Apps Script.", error);
    return NextResponse.json(
      { error: "Tidak dapat menghubungi spreadsheet. Coba lagi sebentar." },
      { status: 502 },
    );
  }
}

export async function GET() {
  return forwardToAppsScript({ action: "list" });
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format request tidak valid." }, { status: 400 });
  }

  if (!isRecord(body) || typeof body.action !== "string") {
    return NextResponse.json({ error: "Aksi todo tidak valid." }, { status: 400 });
  }

  if (body.action === "create") {
    if (!isTodo(body.todo)) {
      return NextResponse.json({ error: "Data tugas tidak valid." }, { status: 400 });
    }
    return forwardToAppsScript({ action: "create", todo: body.todo });
  }

  if (body.action === "toggle") {
    if (typeof body.id !== "string" || typeof body.completed !== "boolean") {
      return NextResponse.json({ error: "Data perubahan tugas tidak valid." }, { status: 400 });
    }
    return forwardToAppsScript({
      action: "toggle",
      id: body.id,
      completed: body.completed,
    });
  }

  if (body.action === "delete") {
    if (typeof body.id !== "string") {
      return NextResponse.json({ error: "ID tugas tidak valid." }, { status: 400 });
    }
    return forwardToAppsScript({ action: "delete", id: body.id });
  }

  if (body.action === "clearCompleted") {
    return forwardToAppsScript({ action: "clearCompleted" });
  }

  return NextResponse.json({ error: "Aksi todo tidak dikenal." }, { status: 400 });
}
