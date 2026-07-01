import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { image } = await request.json(); // base64 string
    
    if (!image) {
      return NextResponse.json({ error: 'No image data provided' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      // Fallback Demo Mode: Returns the user's example MD transfers from the prompt
      console.log("No GEMINI_API_KEY found. Running in demo fallback mode.");
      
      // Simulate network lag
      await new Date(Date.now() + 1000);
      
      const mockParsedTransfers = [
        {
          id: `t_mock_${Date.now()}_1`,
          type: "MD_TRANSFER",
          passengerName: "Mr. John (MD)",
          passengerCount: 1,
          fromHotel: "Hotel A",
          toHotel: "Hotel D",
          // Set pickup time to today at 10:30 AM
          pickupTime: new Date(new Date().setHours(10, 30, 0, 0)).toISOString(),
          status: "ASSIGNED",
          notes: "WhatsApp screenshot: 10:30 AM - Mr. John Hotel A → Hotel D"
        },
        {
          id: `t_mock_${Date.now()}_2`,
          type: "STAFF_TRANSFER",
          passengerName: "Staff 2",
          passengerCount: 1,
          fromHotel: "Hotel C",
          toHotel: "Hotel A",
          // Set pickup time to today at 3:00 PM (15:00)
          pickupTime: new Date(new Date().setHours(15, 0, 0, 0)).toISOString(),
          status: "ASSIGNED",
          notes: "WhatsApp screenshot: 11:15 AM - Staff Transfer Hotel C → Hotel A"
        }
      ];

      return NextResponse.json({
        success: true,
        isDemo: true,
        message: "Demo Sandbox: Extracted sample transfers from WhatsApp mock image. Set GEMINI_API_KEY in .env.local to enable real AI OCR.",
        transfers: mockParsedTransfers
      });
    }

    // Prepare Base64 data for Gemini
    // Remove metadata prefix (e.g. "data:image/png;base64,") if present
    const base64Data = image.split(',')[1] || image;
    const mimeType = image.match(/data:([^;]+);/)?.[1] || "image/png";

    // Call Gemini API via standard REST endpoint
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: "Extract all airport and staff transfers from this screenshot. Return a JSON list. Identify the passenger name (if they have MD or VIP in the name, set type to 'MD_TRANSFER', otherwise 'STAFF_TRANSFER'), standard source hotel name ('Hotel A', 'Hotel B', 'Hotel C', 'Hotel D'), standard destination hotel name, and pickup time. Correct typos and resolve abbreviations to Hotel A, B, C, or D if possible."
              },
              {
                inlineData: {
                  mimeType,
                  data: base64Data
                }
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              transfers: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    passengerName: { type: "STRING" },
                    passengerCount: { type: "INTEGER", description: "Default to 1 if not specified" },
                    type: { type: "STRING", enum: ["MD_TRANSFER", "STAFF_TRANSFER"] },
                    fromHotel: { type: "STRING" },
                    toHotel: { type: "STRING" },
                    pickupTime: { type: "STRING", description: "Time of transfer, e.g. 10:30 AM or 14:00" },
                    notes: { type: "STRING" }
                  },
                  required: ["passengerName", "type", "fromHotel", "toHotel", "pickupTime"]
                }
              }
            }
          }
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Gemini API call failed');
    }

    const result = await response.json();
    const parsedText = result.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!parsedText) {
      throw new Error('Gemini failed to extract text from the screenshot.');
    }

    const parsedJson = JSON.parse(parsedText);
    
    // Process parsed dates to today's ISO dates
    const structuredTransfers = (parsedJson.transfers || []).map((t, idx) => {
      // Parse time string e.g. "10:30 AM" or "14:00"
      const timeStr = t.pickupTime || "12:00 PM";
      const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
      
      let hours = 12;
      let minutes = 0;
      
      if (match) {
        hours = parseInt(match[1], 10);
        minutes = parseInt(match[2], 10);
        const ampm = match[3];
        if (ampm) {
          if (ampm.toUpperCase() === 'PM' && hours < 12) hours += 12;
          if (ampm.toUpperCase() === 'AM' && hours === 12) hours = 0;
        }
      }
      
      const pickupTime = new Date();
      pickupTime.setHours(hours, minutes, 0, 0);

      return {
        id: `t_ocr_${Date.now()}_${idx}`,
        type: t.type || "STAFF_TRANSFER",
        passengerName: t.passengerName || "Staff Member",
        passengerCount: t.passengerCount || 1,
        fromHotel: t.fromHotel || "Hotel A",
        toHotel: t.toHotel || "Hotel D",
        pickupTime: pickupTime.toISOString(),
        status: "ASSIGNED",
        notes: t.notes || "Extracted via Gemini AI OCR"
      };
    });

    return NextResponse.json({
      success: true,
      isDemo: false,
      transfers: structuredTransfers
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
