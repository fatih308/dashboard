export interface AppsScriptTxPayload {
  dateDisplay: string;
  type: string;
  category: string;
  method: string;
  description: string;
  amount: number;
}

export interface AppsScriptResponse {
  ok: boolean;
  message?: string;
  sheetRow?: number;
  sheetName?: string;
}

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `/**
 * FinBI Two-Way Sync — Google Apps Script Web App
 * Tempelkan kode ini di: Google Sheet -> Extensions -> Apps Script
 * Lalu Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone
 */
function getTargetSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  // Prioritaskan sheet bernama "Keuangan" jika ada, jika tidak pakai sheet pertama
  return ss.getSheetByName("Keuangan") || ss.getSheets()[0];
}

function getLastRowInColA(sheet) {
  var values = sheet.getRange("A1:A" + Math.max(sheet.getLastRow(), 1)).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    if (String(values[i][0]).trim() !== "") {
      return i + 1;
    }
  }
  return 1;
}

function normalizeText(v) {
  return String(v === null || v === undefined ? "" : v).trim().toLowerCase();
}

function formatCellDate(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "dd/MM/yyyy");
  }
  return String(val || "").trim();
}

function findMatchingRow(sheet, sheetRow, match) {
  var lastRow = getLastRowInColA(sheet);
  if (sheetRow && sheetRow >= 2 && sheetRow <= lastRow) {
    var rowVals = sheet.getRange(sheetRow, 1, 1, 6).getValues()[0];
    if (
      formatCellDate(rowVals[0]) === String(match.dateDisplay).trim() &&
      normalizeText(rowVals[1]) === normalizeText(match.type) &&
      Number(rowVals[5]) === Number(match.amount)
    ) {
      return sheetRow;
    }
  }
  if (lastRow < 2) return -1;
  var all = sheet.getRange(2, 1, lastRow - 1, 6).getValues();
  for (var i = all.length - 1; i >= 0; i--) {
    var r = all[i];
    if (
      formatCellDate(r[0]) === String(match.dateDisplay).trim() &&
      normalizeText(r[1]) === normalizeText(match.type) &&
      normalizeText(r[2]) === normalizeText(match.category) &&
      normalizeText(r[4]) === normalizeText(match.description) &&
      Number(r[5]) === Number(match.amount)
    ) {
      return i + 2;
    }
  }
  return -1;
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  var sheet = getTargetSheet();
  return jsonOut({
    ok: true,
    message: "FinBI Apps Script aktif",
    sheetName: sheet.getName()
  });
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents || "{}");
    var action = data.action;
    var sheet = getTargetSheet();

    if (action === "ping") {
      return jsonOut({
        ok: true,
        message: "Koneksi berhasil ke sheet " + sheet.getName(),
        sheetName: sheet.getName()
      });
    }

    if (action === "add") {
      var tx = data.transaction;
      var nextRow = getLastRowInColA(sheet) + 1;
      var range = sheet.getRange(nextRow, 1, 1, 6);
      // Set kolom A sebagai teks DD/MM/YYYY agar format konsisten
      sheet.getRange(nextRow, 1).setNumberFormat("@");
      range.setValues([[
        String(tx.dateDisplay),
        String(tx.type),
        String(tx.category),
        String(tx.method),
        String(tx.description),
        Number(tx.amount)
      ]]);
      return jsonOut({ ok: true, sheetRow: nextRow, message: "Baris ditambahkan" });
    }

    if (action === "edit") {
      var targetRow = findMatchingRow(sheet, data.sheetRow, data.match);
      if (targetRow < 2) {
        return jsonOut({ ok: false, message: "Baris asli tidak ditemukan di sheet" });
      }
      var updated = data.transaction;
      sheet.getRange(targetRow, 1).setNumberFormat("@");
      sheet.getRange(targetRow, 1, 1, 6).setValues([[
        String(updated.dateDisplay),
        String(updated.type),
        String(updated.category),
        String(updated.method),
        String(updated.description),
        Number(updated.amount)
      ]]);
      return jsonOut({ ok: true, sheetRow: targetRow, message: "Baris diperbarui" });
    }

    if (action === "delete") {
      var delRow = findMatchingRow(sheet, data.sheetRow, data.match);
      if (delRow < 2) {
        return jsonOut({ ok: false, message: "Baris tidak ditemukan di sheet" });
      }
      var lastColARow = getLastRowInColA(sheet);
      // Geser hanya kolom A:F ke atas agar ringkasan kolom H:L tidak bergeser!
      if (delRow < lastColARow) {
        var belowRange = sheet.getRange(delRow + 1, 1, lastColARow - delRow, 6);
        var belowValues = belowRange.getValues();
        sheet.getRange(delRow, 1, belowValues.length, 6).setValues(belowValues);
      }
      sheet.getRange(lastColARow, 1, 1, 6).clearContent();
      return jsonOut({ ok: true, message: "Baris dihapus dari kolom A:F" });
    }

    return jsonOut({ ok: false, message: "Aksi tidak dikenali" });
  } catch (err) {
    return jsonOut({ ok: false, message: String(err) });
  }
}
`;

export async function callAppsScript(
  webAppUrl: string,
  payload:
    | { action: 'ping' }
    | { action: 'add'; transaction: AppsScriptTxPayload }
    | {
        action: 'edit';
        sheetRow?: number;
        match: AppsScriptTxPayload;
        transaction: AppsScriptTxPayload;
      }
    | {
        action: 'delete';
        sheetRow?: number;
        match: AppsScriptTxPayload;
      }
): Promise<AppsScriptResponse> {
  const url = webAppUrl.trim();
  if (!url || !url.startsWith('https://script.google.com/')) {
    throw new Error(
      'URL Apps Script tidak valid (harus diawali https://script.google.com/).'
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    // Gunakan text/plain agar menjadi CORS simple request (tanpa preflight OPTIONS)
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Apps Script merespons HTTP ${response.status}.`);
    }

    const text = await response.text();
    try {
      const parsed = JSON.parse(text) as AppsScriptResponse;
      if (!parsed.ok) {
        throw new Error(parsed.message || 'Gagal menulis ke Google Sheet.');
      }
      return parsed;
    } catch (e) {
      if (e instanceof Error && e.message !== 'Unexpected end of JSON input') {
        if (text.trim().startsWith('<')) {
          throw new Error(
            'Deployment Apps Script memerlukan akses "Anyone" (bukan "Only myself").'
          );
        }
        throw e;
      }
      return { ok: true };
    }
  } finally {
    clearTimeout(timeoutId);
  }
}
