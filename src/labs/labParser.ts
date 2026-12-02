import { LabReportAnalysis, LabResultItem } from '../types/engine';

export class LabReportParser {
  /**
   * Deterministic and regex-assisted parser for clinical laboratory reports,
   * extracting biomarkers, values, reference ranges, and abnormal flags.
   */
  public static parseText(rawText: string): LabReportAnalysis {
    const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
    const items: LabResultItem[] = [];
    const criticalFindings: string[] = [];

    // Common clinical biomarkers relevant to tele-rehab and systemic health
    const biomarkerPatterns = [
      { name: 'C-Reactive Protein (CRP)', regex: /(?:c-reactive protein|crp)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z/%]+)?(?:\s*\(?(?:ref|range)?\s*([^)\n]+)\)?)?/i, normalMax: 5.0, unit: 'mg/L' },
      { name: 'Erythrocyte Sedimentation Rate (ESR)', regex: /(?:erythrocyte sedimentation rate|esr|sed rate)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z/]+)?(?:\s*\(?(?:ref|range)?\s*([^)\n]+)\)?)?/i, normalMax: 20, unit: 'mm/hr' },
      { name: 'Uric Acid', regex: /(?:uric acid)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z/]+)?(?:\s*\(?(?:ref|range)?\s*([^)\n]+)\)?)?/i, normalMax: 7.2, unit: 'mg/dL' },
      { name: 'D-Dimer', regex: /(?:d-dimer|ddimer)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z/]+)?(?:\s*\(?(?:ref|range)?\s*([^)\n]+)\)?)?/i, normalMax: 0.5, unit: 'ug/mL' },
      { name: 'White Blood Cell Count (WBC)', regex: /(?:white blood cells?|white blood cell count|wbc|leukocytes)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z0-9/^]+)?(?:\s*\(?(?:ref|range)?\s*([^)\n]+)\)?)?/i, normalMin: 4.0, normalMax: 11.0, unit: 'x10^3/uL' },
      { name: 'Hemoglobin (Hb)', regex: /(?:hemoglobin|hgb|hb)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z/]+)?(?:\s*\(?(?:ref|range)?\s*([^)\n]+)\)?)?/i, normalMin: 12.0, normalMax: 17.5, unit: 'g/dL' },
      { name: 'Creatine Kinase (CK)', regex: /(?:creatine kinase|ck|cpk)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z/]+)?(?:\s*\(?(?:ref|range)?\s*([^)\n]+)\)?)?/i, normalMax: 200, unit: 'U/L' },
      { name: 'Rheumatoid Factor (RF)', regex: /(?:rheumatoid factor|rf)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?|positive|negative)\s*([a-zA-Z/]+)?(?:\s*\(?(?:ref|range)?\s*([^)\n]+)\)?)?/i, normalMax: 14, unit: 'IU/mL' },
      { name: 'Estimated GFR (eGFR)', regex: /(?:egfr)[^0-9\n:]*[:\s]+([<>]?\s*\d+)\s*([a-zA-Z/]+)?/i, normalMin: 60, unit: 'mL/min' },
      { name: 'Serum Creatinine', regex: /(?:creatinine)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z/]+)?(?:\s*\(?(?:ref|range)?\s*([^)\n]+)\)?)?/i, normalMax: 1.3, unit: 'mg/dL' },
      { name: 'Blood Glucose (Fasting)', regex: /(?:glucose|fasting blood sugar)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*([a-zA-Z/]+)?/i, normalMax: 100, unit: 'mg/dL' },
      { name: 'HbA1c', regex: /(?:hba1c|glycated hemoglobin)[^0-9\n:]*[:\s]+([<>]?\s*\d+(?:\.\d+)?)\s*(%)?/i, normalMax: 5.7, unit: '%' },
    ];

    for (const biomarker of biomarkerPatterns) {
      const match = rawText.match(biomarker.regex);
      if (match) {
        const rawVal = match[1]?.trim() || '';
        const numVal = parseFloat(rawVal.replace(/[<>]/g, ''));
        const detectedUnit = match[2]?.trim() || biomarker.unit || '';
        const detectedRange = match[3]?.trim() || '';

        let flag: 'NORMAL' | 'HIGH' | 'LOW' | 'CRITICAL' = 'NORMAL';

        if (!isNaN(numVal)) {
          if (biomarker.normalMax !== undefined && numVal > biomarker.normalMax) {
            flag = numVal > biomarker.normalMax * 2 ? 'CRITICAL' : 'HIGH';
          } else if (biomarker.normalMin !== undefined && numVal < biomarker.normalMin) {
            flag = numVal < biomarker.normalMin * 0.7 ? 'CRITICAL' : 'LOW';
          }
        }

        let interp = `Within standard physiological range.`;
        if (flag === 'HIGH' || flag === 'CRITICAL') {
          interp = `Elevated relative to standard reference limit.`;
          criticalFindings.push(`${biomarker.name} is elevated at ${rawVal} ${detectedUnit}`);
        } else if (flag === 'LOW') {
          interp = `Below standard physiological range.`;
          criticalFindings.push(`${biomarker.name} is below range at ${rawVal} ${detectedUnit}`);
        }

        items.push({
          testName: biomarker.name,
          result: rawVal,
          numericValue: isNaN(numVal) ? undefined : numVal,
          unit: detectedUnit,
          referenceRange: detectedRange || (biomarker.normalMin ? `${biomarker.normalMin} - ${biomarker.normalMax}` : `< ${biomarker.normalMax}`),
          abnormalFlag: flag,
          clinicalInterpretation: interp,
        });
      }
    }

    // Generic fallback for tabular lines if regex didn't catch or for additional items
    if (items.length === 0) {
      // Look for lines like "Test: Value Unit (Ref)"
      for (const line of lines) {
        const parts = line.split(/[:\t,]/);
        if (parts.length >= 2) {
          const test = parts[0].trim();
          const val = parts[1].trim();
          if (test.length > 2 && val.length > 0 && /\d/.test(val)) {
            items.push({
              testName: test,
              result: val,
              referenceRange: 'See laboratory baseline',
              abnormalFlag: 'NORMAL',
              clinicalInterpretation: 'Reported laboratory value extracted from document.',
            });
          }
        }
      }
    }

    const summary = items.length > 0
      ? `Extracted ${items.length} laboratory test parameter(s). ${criticalFindings.length > 0 ? `Abnormal findings noted in: ${criticalFindings.join('; ')}.` : 'No critical out-of-range deviations flagged based on parsed values.'}`
      : 'Laboratory report text processed. No standardized lower limb or inflammatory markers were automatically matched in the text payload.';

    return {
      items,
      criticalFindings,
      clinicalSummary: summary,
      caveatNotes: [
        'IMPORTANT: Laboratory findings must never be interpreted in isolation or used for standalone diagnosis.',
        'Reference ranges vary between diagnostic laboratories, instrumentation, and individual clinical demographics.',
        'Always share laboratory reports with your attending physician or rheumatologist for clinical correlation.',
      ],
    };
  }
}
