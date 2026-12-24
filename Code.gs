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
