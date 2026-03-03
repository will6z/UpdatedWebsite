/**
 * Google Apps Script — BlackBOX Lead Capture
 *
 * SETUP:
 * 1. Open your Google Sheet.
 * 2. Go to Extensions > Apps Script.
 * 3. Delete any existing code and paste this entire file.
 * 4. Click Deploy > Manage deployments > Edit (pencil icon).
 *    - Version: New version
 *    - Click Deploy
 */

var SHEET_NAME = 'Leads';

var HEADERS = [
  'Timestamp',
  'First Name',
  'Last Name',
  'Email',
  'Phone',
  'Address',
  'City',
  'State',
  'Zip',
  'Bedrooms',
  'Bathrooms',
  'Sq Ft',
  'Year Built',
  'Lot Size',
  'Timeline',
  'Motivations',
  'Price Expectation',
  'Owner Type',
  'Kitchen Countertops',
  'Kitchen Quality',
  'Bathroom Quality',
  'Living Room Quality',
  'HOA',
  'HOA Fees',
  'Property Issues',
  'SMS Consent',
  'Source'
];

function doGet(e) {
  if (!e.parameter.data) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', message: 'BlackBOX Lead Capture is running.' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  try {
    var data = JSON.parse(e.parameter.data);
    var sheet = getOrCreateSheet();

    var row = [
      data.timestamp || new Date().toISOString(),
      data.firstName || '',
      data.lastName || '',
      data.email || '',
      data.phone || '',
      data.address || '',
      data.city || '',
      data.state || '',
      data.zip || '',
      data.bedrooms || '',
      data.bathrooms || '',
      data.squareFeet || '',
      data.yearBuilt || '',
      data.lotSize || '',
      data.timeline || '',
      data.motivations || '',
      data.priceExpectation || '',
      data.ownerType || '',
      data.kitchenCountertops || '',
      data.kitchenQuality || '',
      data.bathroomQuality || '',
      data.livingRoomQuality || '',
      data.hasHOA || '',
      data.hoaFees || '',
      data.propertyIssues || '',
      data.smsConsent || '',
      data.source || ''
    ];

    sheet.appendRow(row);

    return ContentService
      .createTextOutput(JSON.stringify({ success: true, row: sheet.getLastRow() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = getOrCreateSheet();

    var row = [
      data.timestamp || new Date().toISOString(),
      data.firstName || '',
      data.lastName || '',
      data.email || '',
      data.phone || '',
      data.address || '',
      data.city || '',
      data.state || '',
      data.zip || '',
      data.bedrooms || '',
      data.bathrooms || '',
      data.squareFeet || '',
      data.yearBuilt || '',
      data.lotSize || '',
      data.timeline || '',
      data.motivations || '',
      data.priceExpectation || '',
      data.ownerType || '',
      data.kitchenCountertops || '',
      data.kitchenQuality || '',
      data.bathroomQuality || '',
      data.livingRoomQuality || '',
      data.hasHOA || '',
      data.hoaFees || '',
      data.propertyIssues || '',
      data.smsConsent || '',
      data.source || ''
    ];

    sheet.appendRow(row);

    return ContentService
      .createTextOutput(JSON.stringify({ success: true, row: sheet.getLastRow() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function getOrCreateSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  return sheet;
}
