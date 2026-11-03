import express from 'express';
import { editPdf, downloadPdf, getPdfInfo } from '../controllers/pdfController.js';

const router = express.Router();

router.post('/edit', editPdf);
router.get('/download', downloadPdf);
router.get('/info', getPdfInfo);

export default router;
