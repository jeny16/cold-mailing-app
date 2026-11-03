import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCRIPT_PATH = path.resolve(__dirname, '../services/pdf/pdfEditor.py');
const DEFAULT_PDF_PATH = '/Users/jenypansuriya/Downloads/ahmedabad - andheri.pdf';

export async function editPdf(req, res) {
  try {
    const {
      filePath = DEFAULT_PDF_PATH,
      mode = 'only_nidhi',
      names = 'JENY V P,SOHAM K S',
    } = req.body;

    const inputPath = filePath || DEFAULT_PDF_PATH;
    if (!fs.existsSync(inputPath)) {
      return res.status(404).json({ success: false, error: `File not found: ${inputPath}` });
    }

    const dir = path.dirname(inputPath);
    const ext = path.extname(inputPath);
    const base = path.basename(inputPath, ext);

    const suffix = mode === 'only_nidhi' ? 'only_nidhi' : 'names_removed';
    const outputPath = path.join(dir, `${base} - ${suffix}${ext}`);
    const previewPath = path.join(dir, `${base} - ${suffix}_preview.png`);

    const args = [
      SCRIPT_PATH,
      '--input', inputPath,
      '--output', outputPath,
      '--mode', mode,
      '--names', names,
      '--preview', previewPath,
    ];

    const proc = spawn('python3', args);
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (d) => (stdout += d.toString()));
    proc.stderr.on('data', (d) => (stderr += d.toString()));

    proc.on('close', (code) => {
      if (code !== 0) {
        return res.status(500).json({ success: false, error: stderr || stdout });
      }

      let previewBase64 = null;
      if (fs.existsSync(previewPath)) {
        previewBase64 = fs.readFileSync(previewPath).toString('base64');
      }

      res.json({
        success: true,
        inputPath,
        outputPath,
        mode,
        previewBase64: previewBase64 ? `data:image/png;base64,${previewBase64}` : null,
      });
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function downloadPdf(req, res) {
  try {
    const filePath = req.query.path || '/Users/jenypansuriya/Downloads/ahmedabad - andheri - edited.pdf';
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'File not found' });
    }
    res.download(filePath);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function getPdfInfo(req, res) {
  try {
    const inputPath = req.query.path || DEFAULT_PDF_PATH;
    const exists = fs.existsSync(inputPath);
    res.json({
      success: true,
      path: inputPath,
      exists,
      size: exists ? fs.statSync(inputPath).size : 0,
      editedFiles: [
        {
          name: 'Nidhi Only (1-Passenger Clean Ticket)',
          path: '/Users/jenypansuriya/Downloads/ahmedabad - andheri - only_nidhi.pdf',
          exists: fs.existsSync('/Users/jenypansuriya/Downloads/ahmedabad - andheri - only_nidhi.pdf'),
        },
        {
          name: 'Edited Ticket',
          path: '/Users/jenypansuriya/Downloads/ahmedabad - andheri - edited.pdf',
          exists: fs.existsSync('/Users/jenypansuriya/Downloads/ahmedabad - andheri - edited.pdf'),
        },
        {
          name: 'Names Blanked Out',
          path: '/Users/jenypansuriya/Downloads/ahmedabad - andheri - names_removed.pdf',
          exists: fs.existsSync('/Users/jenypansuriya/Downloads/ahmedabad - andheri - names_removed.pdf'),
        },
      ],
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}
