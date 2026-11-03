import React, { useState, useEffect } from 'react';
import {
  Input,
  Button,
  Radio,
  Tag,
  Row,
  Col,
  notification,
} from 'antd';
import {
  FilePdfOutlined,
  DownloadOutlined,
  CheckCircleOutlined,
  ScissorOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import {
  PageContainer,
  PageHeader,
  KpiGrid,
  KpiCard,
  SectionCard,
} from '../components/ui/PageLayout';
import { PdfAPI } from '../services/api';

const DEFAULT_PATH = '/Users/jenypansuriya/Downloads/ahmedabad - andheri.pdf';

export function PdfEditor() {
  const [filePath, setFilePath] = useState(DEFAULT_PATH);
  const [fileInfo, setFileInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [mode, setMode] = useState('only_nidhi');
  const [customNames, setCustomNames] = useState('JENY V P, SOHAM K S');
  const [previewImage, setPreviewImage] = useState(null);
  const [lastSavedOutput, setLastSavedOutput] = useState(null);

  const fetchInfo = async () => {
    try {
      setLoading(true);
      const res = await PdfAPI.getPdfInfo(filePath);
      if (res.success) {
        setFileInfo(res);
      }
    } catch (err) {
      console.error('Failed to get PDF info:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInfo();
  }, [filePath]);

  const handleProcess = async (selectedMode = mode) => {
    try {
      setActionLoading(true);
      const res = await PdfAPI.editPdf({
        filePath,
        mode: selectedMode,
        names: customNames,
      });

      if (res.success) {
        setLastSavedOutput(res.outputPath);
        if (res.previewBase64) {
          setPreviewImage(res.previewBase64);
        }
        notification.success({
          message: 'PDF Edited Successfully',
          description: `Saved to: ${res.outputPath}`,
        });
        fetchInfo();
      }
    } catch (err) {
      notification.error({
        message: 'Editing Failed',
        description: err.response?.data?.error || err.message,
      });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        eyebrow="DOCUMENTS & PDF STUDIO"
        title="PDF Redactor & Document Editor"
        subtitle="Inspect local PDF documents, apply vector stream redaction, restructure rows, and export clean PDFs."
        actions={
          <Button icon={<ReloadOutlined />} onClick={fetchInfo} loading={loading}>
            Refresh Files
          </Button>
        }
      />

      <KpiGrid columns={3}>
        <KpiCard
          label="Source Document Status"
          value={fileInfo?.exists ? 'Found on Disk' : 'Missing'}
          icon={fileInfo?.exists ? <CheckCircleOutlined /> : <FilePdfOutlined />}
          tone={fileInfo?.exists ? 'success' : 'danger'}
          meta={filePath.split('/').pop() || 'Target PDF'}
        />
        <KpiCard
          label="Document Size"
          value={fileInfo?.size ? `${Math.round(fileInfo.size / 1024)} KB` : '0 KB'}
          icon={<FilePdfOutlined />}
          tone="brand"
          meta="Vector geometry preserved"
        />
        <KpiCard
          label="Generated Variants"
          value={
            (fileInfo?.editedFiles || []).filter((f) => f.exists).length
          }
          icon={<DownloadOutlined />}
          tone="info"
          meta="Ready for immediate download"
        />
      </KpiGrid>

      {/* Target File Selection */}
      <SectionCard
        title="Target PDF Path"
        subtitle="Specify the local filesystem path of the PDF document to inspect or redact."
      >
        <Input
          value={filePath}
          onChange={(e) => setFilePath(e.target.value)}
          prefix={<FilePdfOutlined style={{ color: '#ef4444' }} />}
          style={{ fontFamily: 'monospace', fontSize: 13 }}
        />
      </SectionCard>

      {/* Ready-To-Download Versions */}
      <SectionCard
        title="Available Output Files"
        subtitle="Processed PDF documents detected in your Downloads directory."
      >
        <Row gutter={[16, 16]}>
          {fileInfo?.editedFiles?.map((file, idx) => (
            <Col xs={24} md={8} key={idx}>
              <div
                style={{
                  padding: 'var(--space-4)',
                  borderRadius: 'var(--radius-md)',
                  border: file.exists
                    ? '1px solid var(--status-success-border)'
                    : '1px solid var(--border)',
                  background: file.exists
                    ? 'var(--status-success-bg)'
                    : 'var(--surface-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-2)',
                  height: '100%',
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 14,
                    color: 'var(--text-primary)',
                  }}
                >
                  {file.name}
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: 'var(--text-muted)',
                    wordBreak: 'break-all',
                    flex: 1,
                  }}
                >
                  {file.path}
                </div>
                <div>
                  {file.exists ? (
                    <Button
                      type="primary"
                      size="small"
                      icon={<DownloadOutlined />}
                      onClick={() => PdfAPI.download(file.path)}
                    >
                      Download PDF
                    </Button>
                  ) : (
                    <Tag style={{ margin: 0 }}>Not yet generated</Tag>
                  )}
                </div>
              </div>
            </Col>
          ))}
        </Row>
      </SectionCard>

      {/* Custom Editor & Processing Options */}
      <SectionCard
        title="Edit & Redaction Options"
        subtitle="Select a processing mode to apply clean vector white-fill redaction."
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Radio.Group
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            style={{ width: '100%' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <Radio
                value="only_nidhi"
                style={{
                  padding: 'var(--space-3) var(--space-4)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  width: '100%',
                  margin: 0,
                }}
              >
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                  Clean 1-Passenger Ticket (Nidhi Only) <Tag color="success">Recommended</Tag>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Completely removes Jeny and Soham rows and renumbers Nidhi to Passenger #1 with matching font alignment.
                </div>
              </Radio>

              <Radio
                value="remove_names"
                style={{
                  padding: 'var(--space-3) var(--space-4)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  width: '100%',
                  margin: 0,
                }}
              >
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                  Blank Out Names Only
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Erases the text names &quot;JENY V P&quot; and &quot;SOHAM K S&quot; while keeping age, gender, and status columns in place.
                </div>
              </Radio>
            </div>
          </Radio.Group>

          {mode === 'remove_names' && (
            <div>
              <label
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  display: 'block',
                  marginBottom: 'var(--space-2)',
                }}
              >
                NAMES OR PHRASES TO ERASE (COMMA SEPARATED)
              </label>
              <Input
                value={customNames}
                onChange={(e) => setCustomNames(e.target.value)}
                placeholder="e.g. JENY V P, SOHAM K S"
              />
            </div>
          )}

          <div>
            <Button
              type="primary"
              icon={<ScissorOutlined />}
              onClick={() => handleProcess(mode)}
              loading={actionLoading}
            >
              {mode === 'only_nidhi'
                ? 'Generate Clean 1-Passenger Ticket (Nidhi Only)'
                : 'Erase Selected Names'}
            </Button>
          </div>
        </div>
      </SectionCard>

      {/* Visual Preview */}
      {previewImage && (
        <SectionCard
          title="Live Processed Document Preview"
          actions={
            lastSavedOutput && (
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                onClick={() => PdfAPI.download(lastSavedOutput)}
              >
                Download ({lastSavedOutput.split('/').pop()})
              </Button>
            )
          }
        >
          <div
            style={{
              textAlign: 'center',
              background: 'var(--surface-subtle)',
              padding: 'var(--space-4)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
            }}
          >
            <img
              src={previewImage}
              alt="Processed PDF Ticket Preview"
              style={{
                maxWidth: '100%',
                height: 'auto',
                border: '1px solid var(--border-strong)',
                borderRadius: 'var(--radius-xs)',
              }}
            />
          </div>
        </SectionCard>
      )}

      <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
        <SafetyCertificateOutlined style={{ color: 'var(--brand-text)', marginRight: 6 }} />
        Vector redaction applies clean white fill across the underlying PDF streams while preserving full page geometry.
      </div>
    </PageContainer>
  );
}

export default PdfEditor;
