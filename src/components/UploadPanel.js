import React, { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, Image as ImageIcon, CheckCircle, AlertTriangle, RefreshCw, Trash } from 'lucide-react';
import * as XLSX from 'xlsx';

export default function UploadPanel({ onTripsImported }) {
  const [excelPreview, setExcelPreview] = useState([]);
  const [screenshotPreview, setScreenshotPreview] = useState([]);
  const [loadingExcel, setLoadingExcel] = useState(false);
  const [loadingOcr, setLoadingOcr] = useState(false);
  const [excelFile, setExcelFile] = useState(null);
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotBase64, setScreenshotBase64] = useState(null);
  const [message, setMessage] = useState(null);

  const excelInputRef = useRef(null);
  const ocrInputRef = useRef(null);

  // Helper to parse pax counts (like "2+1" -> 3)
  const parsePaxCount = (val) => {
    if (val === undefined || val === null) return 1;
    const valStr = String(val).trim();
    if (valStr.includes('+')) {
      const parts = valStr.split('+').map(p => parseInt(p.trim(), 10) || 0);
      return parts.reduce((acc, curr) => acc + curr, 0);
    }
    const parsed = parseInt(valStr, 10);
    return isNaN(parsed) ? 1 : parsed;
  };

  // Helper to parse Excel dates and times
  const parseExcelDateTime = (rawDate, rawTime) => {
    const today = new Date();
    let targetDate = new Date(today);

    // 1. Try to parse date
    if (rawDate) {
      const dateStr = String(rawDate).trim();
      // Handle DD.MM.YYYY
      const dateParts = dateStr.split('.');
      if (dateParts.length === 3) {
        const day = parseInt(dateParts[0], 10);
        const month = parseInt(dateParts[1], 10) - 1; // 0-indexed
        const year = parseInt(dateParts[2], 10);
        if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
          targetDate.setFullYear(year, month, day);
        }
      }
    }

    // 2. Try to parse time
    let hours = 8; // Default morning
    let minutes = 0;

    if (rawTime) {
      const timeStr = String(rawTime).trim().toLowerCase();
      // Excel sometimes returns times as decimals (e.g. 0.229 represents 5:30 AM)
      const decimalTime = parseFloat(rawTime);
      if (!isNaN(decimalTime) && decimalTime > 0 && decimalTime < 1 && String(rawTime).indexOf(':') === -1) {
        const totalMinutes = Math.round(decimalTime * 24 * 60);
        hours = Math.floor(totalMinutes / 60);
        minutes = totalMinutes % 60;
      } else if (timeStr === 'tba') {
        hours = 12; // Placeholder for TBA
        minutes = 0;
      } else {
        const match = timeStr.match(/(\d+)[:.](\d+)\s*(am|pm)?/i);
        if (match) {
          hours = parseInt(match[1], 10);
          minutes = parseInt(match[2], 10);
          const ampm = match[3];
          if (ampm) {
            if (ampm === 'pm' && hours < 12) hours += 12;
            if (ampm === 'am' && hours === 12) hours = 0;
          }
        }
      }
    }

    targetDate.setHours(hours, minutes, 0, 0);
    return targetDate;
  };

  const handleExcelUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setExcelFile(file);
    setLoadingExcel(true);
    setMessage(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[firstSheetName];
        
        // Convert to 2D Array
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        
        // Find header row dynamically
        let headerRowIdx = -1;
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          if (row.includes('Guest name') || row.includes('ETD From SH') || row.includes('Room No')) {
            headerRowIdx = i;
            break;
          }
        }

        if (headerRowIdx === -1) {
          throw new Error("Could not find standard headers ('Guest name' or 'ETD From SH') in the Excel sheet.");
        }

        const headerRow = rows[headerRowIdx];
        
        // Map header indices
        const indices = {
          sn: headerRow.findIndex(h => String(h).trim() === 'SN'),
          room: headerRow.findIndex(h => String(h).trim().includes('Room')),
          bookingNo: headerRow.findIndex(h => String(h).trim().includes('Booking No')),
          source: headerRow.findIndex(h => String(h).trim().includes('Booking Source')),
          guestName: headerRow.findIndex(h => String(h).trim().includes('Guest name')),
          pax: headerRow.findIndex(h => String(h).trim().includes('No. of Pax')),
          arrDate: headerRow.findIndex(h => String(h).trim().includes('Arr. Date')),
          depDate: headerRow.findIndex(h => String(h).trim().includes('Dep. Date')),
          resort: headerRow.findIndex(h => String(h).trim().includes('Flight/ Resort')),
          etd: headerRow.findIndex(h => String(h).trim().includes('ETD From SH')),
          remarks: headerRow.findIndex(h => String(h).trim().includes('Remarks'))
        };

        const parsedTrips = [];
        
        // Process data rows
        for (let i = headerRowIdx + 1; i < rows.length; i++) {
          const row = rows[i];
          if (!row || row.length === 0) continue;

          const guestNameVal = row[indices.guestName];
          if (!guestNameVal || String(guestNameVal).trim() === '') continue; // Skip rows without guest names
          
          const rawEtd = row[indices.etd];
          const rawDepDate = row[indices.depDate];
          const pickupTime = parseExcelDateTime(rawDepDate, rawEtd);

          const tripObj = {
            id: `t_xlsx_${Date.now()}_${i}`,
            type: 'DEPARTURE',
            passengerName: String(guestNameVal).trim(),
            passengerCount: parsePaxCount(row[indices.pax]),
            fromHotel: 'Samann Host', // Default property name
            toHotel: String(row[indices.resort] || 'Airport').trim(),
            pickupTime: pickupTime.toISOString(),
            status: 'ASSIGNED',
            notes: `Room ${row[indices.room] || 'N/A'} | Booking: ${row[indices.bookingNo] || 'N/A'} | Source: ${row[indices.source] || 'N/A'} | Remarks: ${row[indices.remarks] || 'None'}`
          };

          parsedTrips.push(tripObj);
        }

        setExcelPreview(parsedTrips);
        setLoadingExcel(false);
      } catch (err) {
        console.error(err);
        setMessage({ type: 'error', text: `Failed to parse Excel: ${err.message}` });
        setLoadingExcel(false);
      }
    };

    reader.onerror = () => {
      setMessage({ type: 'error', text: 'Error reading file.' });
      setLoadingExcel(false);
    };

    reader.readAsArrayBuffer(file);
  };

  const handleScreenshotUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setScreenshotFile(file);
    setMessage(null);

    const reader = new FileReader();
    reader.onload = () => {
      setScreenshotBase64(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const runOcrOcr = async () => {
    if (!screenshotBase64) return;
    
    setLoadingOcr(true);
    setMessage(null);

    try {
      const res = await fetch('/api/parse-screenshot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ image: screenshotBase64 })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Server parsing error');
      }

      const data = await res.json();
      
      if (data.success) {
        setScreenshotPreview(data.transfers);
        if (data.isDemo) {
          setMessage({
            type: 'info',
            text: data.message
          });
        } else {
          setMessage({
            type: 'success',
            text: 'AI OCR successfully extracted transfers from screenshot!'
          });
        }
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: `AI OCR parsing failed: ${err.message}` });
    } finally {
      setLoadingOcr(false);
    }
  };

  const submitExcelTrips = () => {
    onTripsImported(excelPreview);
    setExcelPreview([]);
    setExcelFile(null);
    setMessage({ type: 'success', text: `Successfully loaded ${excelPreview.length} departures into schedule!` });
  };

  const submitOcrTrips = () => {
    onTripsImported(screenshotPreview);
    setScreenshotPreview([]);
    setScreenshotFile(null);
    setScreenshotBase64(null);
    setMessage({ type: 'success', text: `Successfully loaded ${screenshotPreview.length} transfers into schedule!` });
  };

  const clearExcel = () => {
    setExcelPreview([]);
    setExcelFile(null);
    if (excelInputRef.current) excelInputRef.current.value = '';
  };

  const clearOcr = () => {
    setScreenshotPreview([]);
    setScreenshotFile(null);
    setScreenshotBase64(null);
    if (ocrInputRef.current) ocrInputRef.current.value = '';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      
      {/* EXCEL UPLOADER CARD */}
      <div className="glass-panel p-6 rounded-xl relative overflow-hidden flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-emerald-400 flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              1. Upload Departure Excel
            </h3>
            {excelPreview.length > 0 && (
              <span className="text-xs bg-emerald-950 text-emerald-400 px-2.5 py-1 rounded-full border border-emerald-500/30">
                {excelPreview.length} Departures Detected
              </span>
            )}
          </div>
          
          <p className="text-sm text-slate-400 mb-4">
            Upload the daily departure details spreadsheet (includes SN, Room, Pax, ETD From SH, and Flight Details).
          </p>

          {!excelFile ? (
            <div 
              onClick={() => excelInputRef.current?.click()}
              className="border-2 border-dashed border-emerald-500/20 hover:border-emerald-500/50 hover:bg-emerald-950/10 rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer transition-all duration-200"
            >
              <Upload className="h-10 w-10 text-emerald-500/60 mb-2 animate-bounce-slow" />
              <span className="text-sm text-slate-300 font-medium">Click or Drag Excel File Here</span>
              <span className="text-xs text-slate-500 mt-1">Supports .xlsx, .xls, .csv</span>
              <input 
                ref={excelInputRef}
                type="file" 
                accept=".xlsx, .xls, .csv" 
                className="hidden" 
                onChange={handleExcelUpload}
              />
            </div>
          ) : (
            <div className="bg-slate-900/60 border border-white/5 rounded-lg p-4 mb-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-2">
                <span className="text-sm font-semibold truncate text-slate-200">{excelFile.name}</span>
                <button onClick={clearExcel} className="p-1 text-slate-500 hover:text-red-400 rounded transition">
                  <Trash className="h-4 w-4" />
                </button>
              </div>
              
              {loadingExcel ? (
                <div className="flex items-center justify-center py-6 gap-2 text-slate-400">
                  <RefreshCw className="h-5 w-5 animate-spin text-emerald-500" />
                  <span>Parsing sheet...</span>
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-2 text-xs">
                  {excelPreview.map((item, index) => (
                    <div key={index} className="flex justify-between items-center bg-slate-950/40 p-2 rounded border border-white/5">
                      <div className="truncate">
                        <span className="font-semibold text-slate-300">{item.passengerName}</span>
                        <span className="text-slate-500 ml-1">({item.passengerCount} Pax)</span>
                        <span className="block text-[10px] text-slate-400">
                          {new Date(item.pickupTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {item.toHotel}
                        </span>
                      </div>
                      <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                        Room {item.notes.split('|')[0].replace('Room ', '')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {excelPreview.length > 0 && !loadingExcel && (
          <button
            onClick={submitExcelTrips}
            className="w-full mt-4 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-medium rounded-lg shadow-lg hover:shadow-emerald-950/20 transition flex items-center justify-center gap-2"
          >
            <CheckCircle className="h-4 w-4" />
            Inject {excelPreview.length} departures into Schedule
          </button>
        )}
      </div>

      {/* SCREENSHOT OCR CARD */}
      <div className="glass-panel p-6 rounded-xl relative overflow-hidden flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-blue-400 flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              2. Upload MD/Staff screenshot
            </h3>
            {screenshotPreview.length > 0 && (
              <span className="text-xs bg-blue-950 text-blue-400 px-2.5 py-1 rounded-full border border-blue-500/30">
                {screenshotPreview.length} Transfers Parsed
              </span>
            )}
          </div>

          <p className="text-sm text-slate-400 mb-4">
            Upload a screenshot containing transfers (e.g. from WhatsApp). Gemini AI will parse the details and add them.
          </p>

          {!screenshotFile ? (
            <div 
              onClick={() => ocrInputRef.current?.click()}
              className="border-2 border-dashed border-blue-500/20 hover:border-blue-500/50 hover:bg-blue-950/10 rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer transition-all duration-200"
            >
              <Upload className="h-10 w-10 text-blue-500/60 mb-2 animate-bounce-slow" />
              <span className="text-sm text-slate-300 font-medium">Click or Drag Screenshot Here</span>
              <span className="text-xs text-slate-500 mt-1">Supports PNG, JPG, WEBP</span>
              <input 
                ref={ocrInputRef}
                type="file" 
                accept="image/*" 
                className="hidden" 
                onChange={handleScreenshotUpload}
              />
            </div>
          ) : (
            <div className="bg-slate-900/60 border border-white/5 rounded-lg p-4 mb-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-2">
                <span className="text-sm font-semibold truncate text-slate-200">{screenshotFile.name}</span>
                <button onClick={clearOcr} className="p-1 text-slate-500 hover:text-red-400 rounded transition">
                  <Trash className="h-4 w-4" />
                </button>
              </div>

              {screenshotBase64 && !screenshotPreview.length && !loadingOcr && (
                <div className="flex flex-col items-center justify-center py-4">
                  <img src={screenshotBase64} alt="Upload Preview" className="max-h-24 object-contain rounded border border-white/10 mb-3 shadow" />
                  <button
                    onClick={runOcrOcr}
                    className="py-1.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-md shadow flex items-center gap-1.5 transition"
                  >
                    <RefreshCw className="h-3.5 w-3.5 animate-spin-slow" />
                    Extract text with Gemini AI
                  </button>
                </div>
              )}

              {loadingOcr && (
                <div className="flex items-center justify-center py-6 gap-2 text-slate-400">
                  <RefreshCw className="h-5 w-5 animate-spin text-blue-500" />
                  <span>OCR & AI Processing screenshot...</span>
                </div>
              )}

              {screenshotPreview.length > 0 && !loadingOcr && (
                <div className="max-h-48 overflow-y-auto space-y-2 text-xs">
                  {screenshotPreview.map((item, index) => (
                    <div key={index} className="flex justify-between items-center bg-slate-950/40 p-2 rounded border border-white/5">
                      <div className="truncate">
                        <span className="font-semibold text-slate-300">{item.passengerName}</span>
                        <span className="text-slate-500 ml-1">({item.passengerCount} Pax)</span>
                        <span className="block text-[10px] text-slate-400">
                          {new Date(item.pickupTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {item.fromHotel} → {item.toHotel}
                        </span>
                      </div>
                      <span className={`text-[9px] px-2 py-0.5 rounded font-medium border ${
                        item.type === 'MD_TRANSFER' 
                          ? 'bg-blue-950/40 border-blue-500/30 text-blue-400' 
                          : 'bg-amber-950/40 border-amber-500/30 text-amber-400'
                      }`}>
                        {item.type === 'MD_TRANSFER' ? 'VIP MD' : 'Staff'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {screenshotPreview.length > 0 && !loadingOcr && (
          <button
            onClick={submitOcrTrips}
            className="w-full mt-4 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium rounded-lg shadow-lg hover:shadow-blue-950/20 transition flex items-center justify-center gap-2"
          >
            <CheckCircle className="h-4 w-4" />
            Inject {screenshotPreview.length} transfers into Schedule
          </button>
        )}
      </div>

      {/* FEEDBACK STATUS ALERT */}
      {message && (
        <div className={`col-span-1 lg:col-span-2 p-4 rounded-lg flex items-start gap-3 border ${
          message.type === 'success' 
            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300' 
            : message.type === 'info'
            ? 'bg-blue-950/40 border-blue-500/30 text-blue-300'
            : 'bg-red-950/40 border-red-500/30 text-red-300'
        }`}>
          {message.type === 'error' ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />
          ) : (
            <CheckCircle className="h-5 w-5 shrink-0 text-emerald-400" />
          )}
          <span className="text-sm">{message.text}</span>
        </div>
      )}

    </div>
  );
}
