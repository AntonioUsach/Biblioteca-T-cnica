const SHEET_NAME = 'documentos';
const FOLDER_ID = '13JW59FGdHQU2PtswToMGYwcnpv9F3yI_';

function doGet() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  const rows = sheet.getDataRange().getValues();
  const headers = rows.shift();

  const data = rows
    .filter(row => row[0] !== '')
    .map(row => {
      const obj = {};
      headers.forEach((h, i) => obj[h] = row[i]);
      return obj;
    });

  return ContentService
    .createTextOutput(JSON.stringify({ status: 'ok', data }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('No se recibieron datos en la solicitud POST.');
    }

    const payload = JSON.parse(e.postData.contents);
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    if (!sheet) {
      throw new Error('No se encontró la hoja "' + SHEET_NAME + '".');
    }

    let fileUrl = payload.driveUrl || '';

    // Si viene un archivo adjunto en Base64, se guarda en Drive
    if (payload.fileData && payload.fileName) {
      const folder = DriveApp.getFolderById(FOLDER_ID);
      const decoded = Utilities.base64Decode(payload.fileData);
      const blob = Utilities.newBlob(
        decoded,
        payload.mimeType || 'application/octet-stream',
        payload.fileName
      );
      const file = folder.createFile(blob);

      // En cuentas corporativas Google Workspace, ANYONE_WITH_LINK puede estar restringido.
      // Lo intentamos sin bloquear el guardado en Drive ni en Sheets si la política lo impide.
      try {
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (shareErr1) {
        try {
          file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
        } catch (shareErr2) {
          Logger.log('Aviso al configurar permisos de compartido: ' + shareErr2);
        }
      }

      fileUrl = file.getUrl();
    }

    const nextId = Math.max(1, sheet.getLastRow());
    sheet.appendRow([
      nextId,
      payload.code || '',
      payload.title || '',
      payload.category || '',
      payload.format || 'PDF',
      payload.size || '1.0 MB',
      payload.updated || '',
      payload.sector || '',
      payload.docType || '',
      payload.part || '',
      payload.summary || '',
      fileUrl,
      payload.badgeColor || 'bg-skyPastel-bg text-skyPastel-text'
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', id: nextId, driveUrl: fileUrl }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    Logger.log('Error en doPost: ' + err);
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Función auxiliar para autorizar permisos de Google Drive en Apps Script
function probarPermisoDrive() {
  const folder = DriveApp.getFolderById(FOLDER_ID);
  Logger.log(folder.getName());
}

// =========================================================
// ESCANEO MASIVO DE DRIVE -> HOJA 'inventario_drive'
// Ejecutar manualmente desde el editor de Apps Script
// =========================================================
function escanearDriveAInventario() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetName = 'inventario_drive';
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  } else {
    sheet.clearContents();
  }

  const headers = [
    'id', 'code', 'title', 'category', 'format', 'size',
    'updated', 'sector', 'docType', 'part', 'summary',
    'driveUrl', 'badgeColor', 'ruta_carpeta', 'estado_revision'
  ];
  sheet.appendRow(headers);

  const rootFolder = DriveApp.getFolderById(FOLDER_ID);
  const rows = [];
  const counters = {};

  const catPrefixMap = {
    'Terminal Descarga': 'TEC-TD',
    'Terminal Embarque': 'TEC-TE',
    'Infraestructura': 'TEC-IN',
    'Bodega IM': 'TEC-BM'
  };
  const typePrefixMap = {
    'Información': 'INF',
    'Manual': 'MAN',
    'Plano': 'PLA',
    'Memoria de Calculo': 'MC'
  };

  function inferDocType(name, path) {
    const text = (name + ' ' + path).toLowerCase();
    if (/\.(dwg|dxf|nwd)$/i.test(name) || /plano|dwg|layout|disp gral|diagrama|esquema|isom[eé]trico|canalizaci[oó]n|alumbrado|puesta a tierra|basic design|detail design|civil|el[eé]ctric/i.test(text)) {
      return 'Plano';
    }
    if (/memoria|m[eé]m\.?\s*c[aá]lculo|mem\s*t[eé]cnica|\b-cs-|\bmc\b/i.test(text)) {
      return 'Memoria de Calculo';
    }
    if (/manual|oym|o&m|user manual|instalaci[oó]n|montaje/i.test(text)) {
      return 'Manual';
    }
    return 'Información';
  }

  function inferFormat(fileName, mimeType) {
    if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'GSHEET';
    const parts = fileName.split('.');
    if (parts.length > 1) {
      const ext = parts.pop().toLowerCase();
      if (ext === 'xls' || ext === 'xlsx' || ext === 'xlsm') return 'XLSX';
      if (ext === 'doc' || ext === 'docx') return 'DOCX';
      return ext.toUpperCase().slice(0, 5);
    }
    return 'PDF';
  }

  function formatSize(bytes) {
    if (!bytes || bytes <= 0) return '—';
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function nextCode(category, docType) {
    const cPre = catPrefixMap[category] || 'TEC-GEN';
    const tPre = typePrefixMap[docType] || 'DOC';
    const key = cPre + '-' + tPre;
    counters[key] = (counters[key] || 0) + 1;
    return key + '-' + String(counters[key]).padStart(3, '0');
  }

  function walk(folder, pathParts) {
    const files = folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      const mime = file.getMimeType();
      // Omitir la misma planilla de cálculo raíz
      if (pathParts.length === 0 && mime === 'application/vnd.google-apps.spreadsheet') {
        continue;
      }

      const fileName = file.getName();
      const category = pathParts[0] || 'Infraestructura';
      const sector = pathParts[1] || category;
      const part = pathParts.length > 2 ? pathParts.slice(2).join(' / ') : sector;
      const fullPath = pathParts.join(' / ');
      const docType = inferDocType(fileName, fullPath);
      const code = nextCode(category, docType);
      const title = fileName.replace(/\.[^/.]+$/, '');
      const updated = Utilities.formatDate(file.getLastUpdated(), Session.getScriptTimeZone(), 'dd MMM yyyy');

      rows.push([
        rows.length + 1,
        code,
        title,
        category,
        inferFormat(fileName, mime),
        formatSize(file.getSize()),
        updated,
        sector,
        docType,
        part,
        'Archivo en ' + (fullPath || category) + '.',
        file.getUrl(),
        'bg-skyPastel-bg text-skyPastel-text',
        fullPath,
        'Sugerido'
      ]);
    }

    const subs = folder.getFolders();
    while (subs.hasNext()) {
      const sub = subs.next();
      walk(sub, pathParts.concat([sub.getName()]));
    }
  }

  walk(rootFolder, []);

  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
  Logger.log('Escaneo completado. Total archivos: ' + rows.length);
}
