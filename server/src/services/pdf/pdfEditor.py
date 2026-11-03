import sys
import os
import argparse
import json
import fitz

def remove_names(input_path, output_path, names_to_remove):
    doc = fitz.open(input_path)
    count = 0
    for page in doc:
        for name in names_to_remove:
            if not name.strip():
                continue
            rects = page.search_for(name.strip())
            for r in rects:
                # Add white redaction
                page.add_redact_annot(r, fill=(1, 1, 1))
                count += 1
        page.apply_redactions()
    
    doc.save(output_path)
    return count

def make_only_nidhi(input_path, output_path):
    doc = fitz.open(input_path)
    page = doc[0]
    
    # Extract embedded Calibri font
    font_buffer = None
    for f in doc[0].get_fonts():
        if 'Calibri' in f[3]:
            try:
                font_buffer = doc.extract_font(f[0])[3]
                break
            except Exception:
                pass

    # Redact rows 1, 2, 3: from y=270 to 323 across passenger columns
    page.add_redact_annot(fitz.Rect(25, 270, 500, 323), fill=(1, 1, 1))
    page.apply_redactions()

    # Re-insert Nidhi as passenger 1 using clean standard Helvetica font
    fontname = 'helv'
    fontsize = 10.0

    # Baseline y = 282.75 for row 1
    y = 282.75
    page.insert_text((28.48828125, y), '1. NIDHI G B', fontname=fontname, fontsize=fontsize, color=(0, 0, 0))
    page.insert_text((167.10928344726562, y), '23', fontname=fontname, fontsize=fontsize, color=(0, 0, 0))
    page.insert_text((216.4453125, y), 'F', fontname=fontname, fontsize=fontsize, color=(0, 0, 0))
    page.insert_text((287.5307922363281, y), 'WL/6', fontname=fontname, fontsize=fontsize, color=(0, 0, 0))
    page.insert_text((442.8628234863281, y), 'WL/1', fontname=fontname, fontsize=fontsize, color=(0, 0, 0))

    doc.save(output_path)
    return 1

def generate_preview(pdf_path, preview_image_path):
    doc = fitz.open(pdf_path)
    page = doc[0]
    # Crop to the upper half containing passenger details
    pix = page.get_pixmap(clip=fitz.Rect(0, 0, page.rect.width, 420), dpi=150)
    pix.save(preview_image_path)
    return preview_image_path

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--mode', choices=['only_nidhi', 'remove_names'], default='only_nidhi')
    parser.add_argument('--names', default='JENY V P,SOHAM K S')
    parser.add_argument('--preview', default=None)
    args = parser.parse_args()

    if not os.path.exists(args.input):
        print(json.dumps({'success': False, 'error': f'Input file not found: {args.input}'}))
        sys.exit(1)

    try:
        if args.mode == 'only_nidhi':
            count = make_only_nidhi(args.input, args.output)
        else:
            names_list = [n.strip() for n in args.names.split(',') if n.strip()]
            count = remove_names(args.input, args.output, names_list)

        preview_url = None
        if args.preview:
            generate_preview(args.output, args.preview)
            preview_url = args.preview

        print(json.dumps({
            'success': True,
            'mode': args.mode,
            'output': args.output,
            'redactionsCount': count,
            'preview': preview_url
        }))
    except Exception as e:
        print(json.dumps({'success': False, 'error': str(e)}))
        sys.exit(1)

if __name__ == '__main__':
    main()
