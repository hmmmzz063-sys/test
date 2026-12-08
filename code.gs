const SHEET_NAME = "Tasks";
const HEADERS = ["id", "title", "priority", "completed", "createdAt"];
const ALLOWED_PRIORITIES = ["Rendah", "Normal", "Tinggi"];

function setup() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error("Buka Apps Script dari spreadsheet yang akan digunakan.");
  }

  const properties = PropertiesService.getScriptProperties();
  properties.setProperty("SPREADSHEET_ID", spreadsheet.getId());

  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
}

function doPost(event) {
  try {
    const request = JSON.parse(event.postData.contents);
    const expectedToken = PropertiesService.getScriptProperties().getProperty("API_TOKEN");
    if (!expectedToken || request.token !== expectedToken) {
      return jsonResponse({ ok: false, error: "Unauthorized" });
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = getTasksSheet();
      switch (request.action) {
        case "list":
          return jsonResponse({ ok: true, todos: readTodos(sheet) });
        case "create":
          return createTodo(sheet, request.todo);
        case "toggle":
          return toggleTodo(sheet, request.id, request.completed);
        case "delete":
          return deleteTodo(sheet, request.id);
        case "clearCompleted":
          return clearCompleted(sheet);
        default:
          return jsonResponse({ ok: false, error: "Unknown action" });
      }
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    console.error(error);
    return jsonResponse({ ok: false, error: "Request failed" });
  }
}

function getTasksSheet() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) throw new Error("SPREADSHEET_ID is not configured. Run setup().");

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error("Tasks sheet is missing. Run setup().");
  return sheet;
}

function readTodos(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  return sheet
    .getRange(2, 1, lastRow - 1, HEADERS.length)
    .getValues()
    .map(function (row) {
      return {
        id: String(row[0]),
        title: String(row[1]),
        priority: String(row[2]),
        completed: row[3] === true,
        createdAt: Number(row[4]),
      };
    })
    .reverse();
}

function createTodo(sheet, todo) {
  if (
    !todo ||
    typeof todo.id !== "string" ||
    typeof todo.title !== "string" ||
    !todo.title.trim() ||
    todo.title.length > 300 ||
    ALLOWED_PRIORITIES.indexOf(todo.priority) === -1 ||
    typeof todo.completed !== "boolean" ||
    typeof todo.createdAt !== "number" ||
    !isFinite(todo.createdAt)
  ) {
    return jsonResponse({ ok: false, error: "Invalid task" });
  }

  if (findTodoRow(sheet, todo.id) !== -1) {
    return jsonResponse({ ok: false, error: "Task already exists" });
  }

  sheet.appendRow([
    todo.id,
    todo.title.trim(),
    todo.priority,
    todo.completed,
    todo.createdAt,
  ]);
  return jsonResponse({ ok: true });
}

function toggleTodo(sheet, id, completed) {
  if (typeof id !== "string" || typeof completed !== "boolean") {
    return jsonResponse({ ok: false, error: "Invalid task update" });
  }

  const row = findTodoRow(sheet, id);
  if (row === -1) return jsonResponse({ ok: false, error: "Task not found" });
  sheet.getRange(row, 4).setValue(completed);
  return jsonResponse({ ok: true });
}

function deleteTodo(sheet, id) {
  if (typeof id !== "string") {
    return jsonResponse({ ok: false, error: "Invalid task ID" });
  }

  const row = findTodoRow(sheet, id);
  if (row !== -1) sheet.deleteRow(row);
  return jsonResponse({ ok: true });
}

function clearCompleted(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return jsonResponse({ ok: true });

  const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const remaining = rows.filter(function (row) {
    return row[3] !== true;
  });

  sheet.getRange(2, 1, lastRow - 1, HEADERS.length).clearContent();
  if (remaining.length > 0) {
    sheet.getRange(2, 1, remaining.length, HEADERS.length).setValues(remaining);
  }
  return jsonResponse({ ok: true });
}

function findTodoRow(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let index = 0; index < ids.length; index += 1) {
    if (String(ids[index][0]) === id) return index + 2;
  }
  return -1;
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
