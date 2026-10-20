export const INITIAL_SERVICES = [
  { id: 'ocr-engine', name: 'OCR Engine', desc: 'Tesseract + custom Khmer model', status: 'online', port: 8081 },
  { id: 'text-normalizer', name: 'Text Normalizer', desc: 'Unicode normalization pipeline', status: 'online', port: 8082 },
  { id: 'img-preprocessor', name: 'Image Preprocessor', desc: 'Deskew, binarization, noise reduction', status: 'online', port: 8083 },
  { id: 'jsonl-exporter', name: 'JSONL Exporter', desc: 'Ground-truth dataset formatter', status: 'busy', port: 8084 },
  { id: 'quality-checker', name: 'Quality Checker', desc: 'Character error rate validation', status: 'offline', port: 8085 },
  { id: 'api-gateway', name: 'API Gateway', desc: 'REST API for annotation frontend', status: 'online', port: 3000 },
];

export const INITIAL_LOGS = [
  { ts: '22:08:41', level: 'info', msg: 'Processed img_004231.jpg — 847 characters extracted' },
  { ts: '22:08:39', level: 'info', msg: 'Normalized Unicode for batch #127 (50 images)' },
  { ts: '22:08:35', level: 'warn', msg: 'CER > 5% detected on img_004228.jpg — flagged for review' },
  { ts: '22:08:32', level: 'info', msg: 'Appended 23 records to khmer_ocr_dataset_2026-10.jsonl' },
  { ts: '22:08:28', level: 'error', msg: 'Timeout on img_004229.jpg — retrying (attempt 2/3)' },
  { ts: '22:08:25', level: 'info', msg: 'POST /api/annotations — 201 Created (annotator: socheat)' },
  { ts: '22:08:20', level: 'info', msg: 'Processed img_004230.jpg — 1,203 characters extracted' },
  { ts: '22:08:18', level: 'info', msg: 'Batch #126 complete — 50/50 normalized' },
  { ts: '22:08:14', level: 'info', msg: 'Image preprocessor initialized for batch #128' },
  { ts: '22:08:10', level: 'warn', msg: 'Memory usage at 78% — consider scaling OCR workers' },
  { ts: '22:08:05', level: 'info', msg: 'Health check passed for all 5 active services' },
  { ts: '22:07:58', level: 'info', msg: 'Processed img_004227.jpg — 562 characters extracted' },
];
