"use client";

import {
  useEffect,
  FormEvent,
  useMemo,
  useState,
} from "react";

type Priority = "Rendah" | "Normal" | "Tinggi";
type Filter = "Semua" | "Aktif" | "Selesai";

type Todo = {
  id: string;
  title: string;
  priority: Priority;
  completed: boolean;
  createdAt: number;
};

const filters: Filter[] = ["Semua", "Aktif", "Selesai"];

function isTodoList(value: unknown): value is Todo[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        ["Rendah", "Normal", "Tinggi"].includes(item.priority) &&
        typeof item.completed === "boolean" &&
        typeof item.createdAt === "number",
    )
  );
}

function getApiError(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "string"
  ) {
    return value.error;
  }
  return "Terjadi kesalahan saat menghubungi server.";
}

async function requestTodos(): Promise<Todo[]> {
  const response = await fetch("/api/todos", { cache: "no-store" });
  const result: unknown = await response.json();
  if (!response.ok) throw new Error(getApiError(result));

  if (
    typeof result !== "object" ||
    result === null ||
    !("todos" in result) ||
    !isTodoList(result.todos)
  ) {
    throw new Error("Respons daftar tugas dari server tidak valid.");
  }
  return result.todos;
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="m5 10 3.2 3.2L15.5 6" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M10 4v12M4 10h12" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="8.8" cy="8.8" r="5.6" />
      <path d="m13 13 3.4 3.4" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4.5 6h11M8 6V4.5h4V6m2.8 0-.7 10H5.9L5.2 6m3.3 3v4m3-4v4" />
    </svg>
  );
}

export default function Home() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("Semua");
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("Normal");

  useEffect(() => {
    let active = true;

    async function loadTodos() {
      try {
        const loadedTodos = await requestTodos();
        if (active) setTodos(loadedTodos);
      } catch (cause) {
        console.error("Gagal memuat tugas dari spreadsheet.", cause);
        if (active) setError(cause instanceof Error ? cause.message : "Gagal memuat tugas.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadTodos();
    return () => {
      active = false;
    };
  }, []);

  const activeCount = todos.filter((todo) => !todo.completed).length;
  const completedCount = todos.length - activeCount;
  const visibleTodos = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("id");

    return todos.filter((todo) => {
      const matchesFilter =
        filter === "Semua" ||
        (filter === "Aktif" && !todo.completed) ||
        (filter === "Selesai" && todo.completed);
      return (
        matchesFilter &&
        todo.title.toLocaleLowerCase("id").includes(normalizedQuery)
      );
    });
  }, [filter, query, todos]);

  async function mutateTodo(action: Record<string, unknown>) {
    setPending(true);
    setError("");

    try {
      const response = await fetch("/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(getApiError(result));
      setTodos(await requestTodos());
      return true;
    } catch (cause) {
      console.error("Gagal menyimpan perubahan tugas.", cause);
      setError(cause instanceof Error ? cause.message : "Gagal menyimpan perubahan.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function addTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || pending) return;

    const saved = await mutateTodo({
      action: "create",
      todo: {
        id: crypto.randomUUID(),
        title: trimmedTitle,
        priority,
        completed: false,
        createdAt: Date.now(),
      } satisfies Todo,
    });
    if (saved) {
      setTitle("");
      setPriority("Normal");
    }
  }

  function toggleTodo(todo: Todo) {
    if (pending) return;
    void mutateTodo({
      action: "toggle",
      id: todo.id,
      completed: !todo.completed,
    });
  }

  function removeTodo(id: string) {
    if (pending) return;
    void mutateTodo({ action: "delete", id });
  }

  function clearCompleted() {
    if (pending) return;
    void mutateTodo({ action: "clearCompleted" });
  }

  const completionRate =
    todos.length === 0 ? 0 : Math.round((completedCount / todos.length) * 100);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Spiderlist, beranda">
          <span className="brand-mark">
            <CheckIcon />
          </span>
          <span>spider<span className="brand-period">list</span></span>
        </a>

        <div className="sidebar-label">RUANG KERJA</div>
        <nav className="side-nav" aria-label="Filter tugas">
          {filters.map((item) => (
            <button
              className={`side-link ${filter === item ? "selected" : ""}`}
              key={item}
              onClick={() => setFilter(item)}
              type="button"
            >
              <span className={`nav-icon nav-icon-${item.toLowerCase()}`}>
                {item === "Semua" ? (
                  <span className="inbox-icon" />
                ) : item === "Aktif" ? (
                  <span className="circle-icon" />
                ) : (
                  <CheckIcon />
                )}
              </span>
              <span>{item === "Semua" ? "Kotak masuk" : item}</span>
              <span className="nav-count">
                {item === "Semua"
                  ? todos.length
                  : item === "Aktif"
                    ? activeCount
                    : completedCount}
              </span>
            </button>
          ))}
        </nav>

        <div className="sidebar-note">
          <div className="note-sparkle">✳</div>
          <p>Pelan-pelan, yang penting terus berjalan.</p>
          <span>— catatan untuk hari ini</span>
        </div>

        <div className="sidebar-footer">
          <div className="avatar">D</div>
          <div className="profile-copy">
            <strong>Hari yang baik</strong>
            <span>Spiderlist pribadi</span>
          </div>
          <span className="profile-menu" aria-hidden="true">···</span>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Spiderlist</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{filter === "Semua" ? "Kotak masuk" : filter}</strong>
          </div>
          <label className="search-box">
            <SearchIcon />
            <input
              aria-label="Cari tugas"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari tugas..."
              type="search"
              value={query}
            />
            <kbd>⌘ K</kbd>
          </label>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div>
              <p className="eyebrow">HARI INI</p>
              <h1>Hal kecil, langkah besar<span>.</span></h1>
              <p className="welcome-copy">
                Satu per satu, semua bisa diselesaikan.
              </p>
            </div>
            <div className="completion-card">
              <div className="completion-ring" style={{ "--progress": `${completionRate}%` } as React.CSSProperties}>
                <span>{completionRate}<small>%</small></span>
              </div>
              <div>
                <strong>Progres hari ini</strong>
                <span>{completedCount} dari {todos.length} tugas selesai</span>
              </div>
            </div>
          </div>

          <form className="add-form" onSubmit={addTodo}>
            <span className="add-icon"><PlusIcon /></span>
            <input
              aria-label="Tugas baru"
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Apa yang ingin kamu selesaikan?"
              value={title}
            />
            <select
              aria-label="Prioritas tugas"
              onChange={(event) => setPriority(event.target.value as Priority)}
              value={priority}
            >
              <option value="Rendah">Rendah</option>
              <option value="Normal">Normal</option>
              <option value="Tinggi">Tinggi</option>
            </select>
            <button className="add-button" disabled={!title.trim() || pending || loading} type="submit">
              Tambah tugas <span>↗</span>
            </button>
          </form>
          {error && <p className="api-error" role="alert">{error}</p>}

          <div className="list-toolbar">
            <div className="list-heading">
              <h2>{filter === "Semua" ? "Daftar tugas" : `Tugas ${filter.toLowerCase()}`}</h2>
              <span className="task-total">{visibleTodos.length}</span>
            </div>
            <div className="toolbar-actions">
              <div className="filter-tabs" role="group" aria-label="Filter daftar tugas">
                {filters.map((item) => (
                  <button
                    aria-pressed={filter === item}
                    className={filter === item ? "active" : ""}
                    key={item}
                    onClick={() => setFilter(item)}
                    type="button"
                  >
                    {item}
                  </button>
                ))}
              </div>
              {completedCount > 0 && (
                <button className="clear-button" disabled={pending} onClick={clearCompleted} type="button">
                  Bersihkan selesai
                </button>
              )}
            </div>
          </div>

          <div className="todo-list">
            {loading ? (
              <div className="loading-state">Memuat tugas dari spreadsheet...</div>
            ) : visibleTodos.length > 0 ? (
              visibleTodos.map((todo) => (
                <article className={`todo-row ${todo.completed ? "is-complete" : ""}`} key={todo.id}>
                  <button
                    aria-label={todo.completed ? `Tandai ${todo.title} belum selesai` : `Tandai ${todo.title} selesai`}
                    aria-pressed={todo.completed}
                    className="todo-check"
                    disabled={pending}
                    onClick={() => toggleTodo(todo)}
                    type="button"
                  >
                    {todo.completed && <CheckIcon />}
                  </button>
                  <div className="todo-details">
                    <span className="todo-title">{todo.title}</span>
                    <span className="todo-subtitle">Ditambahkan hari ini</span>
                  </div>
                  <span className={`priority priority-${todo.priority.toLowerCase()}`}>
                    <span />
                    {todo.priority}
                  </span>
                  <button
                    aria-label={`Hapus ${todo.title}`}
                    className="delete-button"
                    disabled={pending}
                    onClick={() => removeTodo(todo.id)}
                    type="button"
                  >
                    <TrashIcon />
                  </button>
                </article>
              ))
            ) : (
              <div className="empty-state">
                <div className="empty-illustration">
                  <span className="empty-sun" />
                  <span className="empty-page"><i /><i /><i /></span>
                </div>
                <h3>{query ? "Tugas tidak ditemukan" : filter === "Selesai" ? "Belum ada yang selesai" : "Daftarmu masih kosong"}</h3>
                <p>
                  {query
                    ? "Coba kata kunci lain, atau tambahkan tugas baru."
                    : "Tulis satu hal yang ingin kamu selesaikan hari ini."}
                </p>
              </div>
            )}
          </div>

          <footer className="list-footer">
            <span><span className="status-dot" />Tersimpan di spreadsheet bersama</span>
            <span>{activeCount} tugas menunggu</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
