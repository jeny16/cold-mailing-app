import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Empty, Input, Modal, Popconfirm, Progress, Tabs, Tag, message } from 'antd';
import {
  PlayCircleOutlined,
  StopOutlined,
  DownloadOutlined,
  DeleteOutlined,
  ThunderboltOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { PageContainer, PageHeader, KpiGrid, KpiCard, SectionCard } from '../components/ui/PageLayout';
import { CustomTable } from '../components/CustomTable';
import { SensorAPI } from '../services/api';

const OFFLINE_AFTER_MS = 15000;
const MAX_RPM_DEFAULT = 300; // gauge full-scale; auto-grows if readings exceed it

/** Dependency-free SVG line chart. */
function LineChart({ points, color = '#465fff', unit = '', height = 180 }) {
  if (!points.length) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No data in this window" />;
  }
  const W = 800;
  const H = height;
  const pad = { l: 44, r: 12, t: 10, b: 22 };
  const xs = points.map((p) => new Date(p.ts).getTime());
  const ys = points.map((p) => p.v);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  let y0 = Math.min(...ys);
  let y1 = Math.max(...ys);
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const padY = (y1 - y0) * 0.1;
  y0 -= padY; y1 += padY;
  const sx = (x) => pad.l + (x1 === x0 ? 0 : ((x - x0) / (x1 - x0)) * (W - pad.l - pad.r));
  const sy = (y) => pad.t + (1 - (y - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${sx(xs[i]).toFixed(1)},${sy(p.v).toFixed(1)}`).join(' ');
  const ticks = [0, 0.5, 1].map((f) => y0 + (y1 - y0) * f);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="chart">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} stroke="var(--border)" strokeDasharray="4 4" />
          <text x={pad.l - 6} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="var(--text-muted)">
            {t.toFixed(unit === '°C' ? 1 : 0)}
          </text>
        </g>
      ))}
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <text x={pad.l} y={H - 4} fontSize="11" fill="var(--text-muted)">{dayjs(x0).format('HH:mm:ss')}</text>
      <text x={W - pad.r} y={H - 4} fontSize="11" fill="var(--text-muted)" textAnchor="end">{dayjs(x1).format('HH:mm:ss')}</text>
    </svg>
  );
}

const fmt = (n, d = 1) => (n === null || n === undefined ? '—' : Number(n).toFixed(d));

export function PocSensor() {
  const [tab, setTab] = useState('live');
  return (
    <PageContainer>
      <PageHeader
        eyebrow="PROOF OF CONCEPT"
        title="Sensor Monitor (PT100 + RPM)"
        subtitle="Live temperature and RPM from the ESP32, with per-batch reports."
      />
      <DemoBar />
      <SectionCard>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            { key: 'live', label: 'Live Monitor', children: <LiveMonitor /> },
            { key: 'batches', label: 'Batch Reports', children: <BatchReports /> },
          ]}
        />
      </SectionCard>
    </PageContainer>
  );
}

function DemoBar() {
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    SensorAPI.live(1).then((d) => setLive(!!d.demoRunning)).catch(() => {});
  }, []);

  const run = async (fn, ok) => {
    try {
      setBusy(true);
      const res = await fn();
      message.success(ok(res));
    } catch (err) {
      message.error(err.response?.data?.error || 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Tag color="warning" style={{ margin: 0 }}>DEMO TOOLS</Tag>
        <span style={{ color: 'var(--text-muted)', fontSize: 13, flex: 1, minWidth: 220 }}>
          Simulated data for trying the dashboard without hardware. It is always labelled SIMULATED and can be removed in one click.
        </span>
        <Button
          loading={busy}
          onClick={() => run(SensorAPI.seedDemo, (r) => (r.created.length ? `Loaded ${r.created.length} demo batches` : 'Demo batches already loaded')).then(() => window.dispatchEvent(new Event('sensor:refresh')))}
        >
          Load demo batches
        </Button>
        <Button
          type={live ? 'default' : 'primary'}
          danger={live}
          loading={busy}
          onClick={() =>
            run(live ? SensorAPI.stopDemoLive : SensorAPI.startDemoLive, () => (live ? 'Live simulation stopped' : 'Live simulation started')).then(() => setLive(!live))
          }
        >
          {live ? 'Stop live simulation' : 'Start live simulation'}
        </Button>
        <Popconfirm
          title="Remove all simulated data?"
          description="Deletes DEMO batches and every simulated reading. Real device data is not touched."
          okText="Remove"
          okButtonProps={{ danger: true }}
          onConfirm={() =>
            run(SensorAPI.clearDemo, (r) => `Removed ${r.removed.readings} readings, ${r.removed.batches} batches`).then(() => { setLive(false); window.dispatchEvent(new Event('sensor:refresh')); })
          }
        >
          <Button danger type="text" loading={busy}>Clear demo data</Button>
        </Popconfirm>
      </div>
    </SectionCard>
  );
}

function LiveMonitor() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [windowMin, setWindowMin] = useState(15);
  const [now, setNow] = useState(Date.now());
  const [batchModal, setBatchModal] = useState(false);
  const [batchId, setBatchId] = useState('');
  const [batchName, setBatchName] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await SensorAPI.live(windowMin));
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Cannot reach the server');
    }
  }, [windowMin]);

  useEffect(() => {
    load();
    const t = setInterval(load, 2000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(t); clearInterval(c); };
  }, [load]);

  const latest = data?.latest;
  const ageMs = latest ? now - new Date(latest.ts).getTime() : Infinity;
  const online = ageMs < OFFLINE_AFTER_MS;
  const maxRpm = useRef(MAX_RPM_DEFAULT);
  if (latest && latest.rpm > maxRpm.current) maxRpm.current = Math.ceil(latest.rpm / 50) * 50;

  const temps = useMemo(() => (data?.series || []).map((p) => ({ ts: p.ts, v: p.temperatureC })), [data]);
  const rpms = useMemo(() => (data?.series || []).map((p) => ({ ts: p.ts, v: p.rpm })), [data]);

  const startBatch = async () => {
    try {
      setBusy(true);
      await SensorAPI.startBatch({ batchId: batchId.trim(), name: batchName.trim() });
      message.success(`Batch ${batchId.trim()} started`);
      setBatchModal(false);
      load();
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to start batch');
    } finally {
      setBusy(false);
    }
  };

  const stopBatch = async () => {
    try {
      await SensorAPI.stopBatch(data.activeBatch.batchId);
      message.success('Batch completed');
      load();
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to stop batch');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {error && <Tag color="error">{error}</Tag>}

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Tag color={online ? 'success' : 'default'} style={{ margin: 0 }}>
          {online ? 'Device online' : latest ? `Offline · last data ${dayjs(latest.ts).fromNow?.() || dayjs(latest.ts).format('HH:mm:ss')}` : 'Waiting for first reading'}
        </Tag>
        {latest?.source === 'simulator' && <Tag color="warning" style={{ margin: 0 }}>SIMULATED DATA</Tag>}
        {data?.activeBatch ? (
          <>
            <Tag color="processing" style={{ margin: 0 }}>Batch {data.activeBatch.batchId} running</Tag>
            <Button size="small" danger icon={<StopOutlined />} onClick={stopBatch}>Stop batch</Button>
          </>
        ) : (
          <Button
            size="small"
            type="primary"
            icon={<PlayCircleOutlined />}
            onClick={() => {
              setBatchId(`B-${dayjs().format('YYYYMMDD-HHmm')}`);
              setBatchName('');
              setBatchModal(true);
            }}
          >
            Start batch
          </Button>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {[5, 15, 60].map((m) => (
            <Button key={m} size="small" type={windowMin === m ? 'primary' : 'default'} onClick={() => setWindowMin(m)}>
              {m} min
            </Button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
        <div style={{ border: '1px solid var(--border)', borderRadius: 16, padding: 24, textAlign: 'center' }}>
          <div style={{ color: 'var(--text-muted)', marginBottom: 8 }}>Temperature</div>
          <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.1, color: online ? 'var(--text-primary)' : 'var(--text-muted)' }}>
            {latest ? fmt(latest.temperatureC) : '—'}
            <span style={{ fontSize: 24, fontWeight: 500 }}> °C</span>
          </div>
        </div>
        <div style={{ border: '1px solid var(--border)', borderRadius: 16, padding: 24, textAlign: 'center' }}>
          <div style={{ color: 'var(--text-muted)', marginBottom: 8 }}>RPM</div>
          <Progress
            type="dashboard"
            percent={latest ? Math.min(100, (latest.rpm / maxRpm.current) * 100) : 0}
            format={() => (latest ? Math.round(latest.rpm) : '—')}
            strokeColor="#12b76a"
            size={150}
          />
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>full scale {maxRpm.current} rpm</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
        <SectionCard title="Temperature (°C)" subtitle={`Last ${windowMin} minutes`}>
          <LineChart points={temps} color="#f04438" unit="°C" />
        </SectionCard>
        <SectionCard title="RPM" subtitle={`Last ${windowMin} minutes`}>
          <LineChart points={rpms} color="#12b76a" unit="rpm" />
        </SectionCard>
      </div>

      <Modal
        open={batchModal}
        title="Start batch"
        okText="Start"
        onOk={startBatch}
        okButtonProps={{ disabled: !batchId.trim() }}
        confirmLoading={busy}
        onCancel={() => setBatchModal(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Batch ID</div>
            <Input value={batchId} onChange={(e) => setBatchId(e.target.value)} maxLength={60} />
          </div>
          <div>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Description (optional)</div>
            <Input value={batchName} onChange={(e) => setBatchName(e.target.value)} maxLength={160} />
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Every reading received while this batch runs is tagged with its ID. Starting a batch ends any batch still running.
          </div>
        </div>
      </Modal>
    </div>
  );
}

function BatchReports() {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [report, setReport] = useState(null);

  const load = useCallback(async () => {
    try {
      setBatches((await SensorAPI.batches()).batches || []);
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to load batches');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    window.addEventListener('sensor:refresh', load);
    return () => window.removeEventListener('sensor:refresh', load);
  }, [load]);

  const open = async (batchId) => {
    setSelected(batchId);
    setReport(null);
    try {
      setReport(await SensorAPI.batch(batchId));
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to load report');
    }
  };

  const remove = async (batchId) => {
    try {
      await SensorAPI.deleteBatch(batchId);
      if (selected === batchId) { setSelected(null); setReport(null); }
      message.success('Batch deleted');
      load();
    } catch (err) {
      message.error(err.response?.data?.error || 'Failed to delete');
    }
  };

  const exportCsv = () => {
    const lines = ['timestamp,temperature_c,rpm', ...report.series.map((p) => `${new Date(p.ts).toISOString()},${p.temperatureC},${p.rpm}`)];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `batch-${report.batch.batchId}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const columns = [
    { title: 'Batch', dataIndex: 'batchId', key: 'batchId', render: (id, b) => (<div><strong>{id}</strong>{b.name && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{b.name}</div>}</div>) },
    { title: 'Status', dataIndex: 'status', key: 'status', render: (s) => <Tag color={s === 'active' ? 'processing' : 'default'} style={{ margin: 0 }}>{s}</Tag> },
    { title: 'Started', dataIndex: 'startedAt', key: 'startedAt', render: (d) => dayjs(d).format('DD MMM YYYY HH:mm') },
    { title: 'Samples', key: 'samples', align: 'right', render: (_, b) => b.summary?.samples ?? 0 },
    { title: 'Avg temp', key: 'avg', align: 'right', render: (_, b) => (b.summary ? `${fmt(b.summary.tempAvg)} °C` : '—') },
    { title: 'Max temp', key: 'max', align: 'right', render: (_, b) => (b.summary ? `${fmt(b.summary.tempMax)} °C` : '—') },
    {
      title: '', key: 'actions', align: 'right', width: 150,
      render: (_, b) => (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Button size="small" onClick={() => open(b.batchId)}>Report</Button>
          <Popconfirm title="Delete this batch and all its readings?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => remove(b.batchId)}>
            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  const s = report?.stats;
  const dur = s ? dayjs(s.lastTs).diff(dayjs(s.firstTs), 'minute') : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button icon={<ReloadOutlined />} onClick={load}>Refresh</Button>
      </div>
      <CustomTable
        dataSource={batches}
        columns={columns}
        rowKey="_id"
        loading={loading}
        pagination={{ pageSize: 8, hideOnSinglePage: true }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No batches yet. Start one from the Live Monitor tab." /> }}
      />

      {selected && (
        <SectionCard
          title={`Batch ${selected}`}
          subtitle={report?.batch.name || undefined}
          actions={report && report.series.length > 0 && <Button size="small" icon={<DownloadOutlined />} onClick={exportCsv}>Export CSV</Button>}
        >
          {!report ? 'Loading…' : !s ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No readings were recorded for this batch." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {report.simulated && <Tag color="warning" style={{ alignSelf: 'flex-start' }}>Contains SIMULATED readings</Tag>}
              <KpiGrid columns={4}>
                <KpiCard label="Avg Temperature" value={`${fmt(s.tempAvg)}°C`} icon={<ThunderboltOutlined />} tone="warning" meta={`${fmt(s.tempMin)}–${fmt(s.tempMax)}°C`} />
                <KpiCard label="Peak Temperature" value={`${fmt(s.tempMax)}°C`} icon={<ThunderboltOutlined />} tone="brand" meta="Maximum" />
                <KpiCard label="Avg RPM" value={fmt(s.rpmAvg, 0)} icon={<ThunderboltOutlined />} tone="success" meta={`max ${fmt(s.rpmMax, 0)}`} />
                <KpiCard label="Duration" value={`${dur} min`} icon={<ThunderboltOutlined />} tone="info" meta={`${s.samples} samples`} />
              </KpiGrid>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
                <div><div style={{ fontWeight: 600, marginBottom: 8 }}>Temperature (°C)</div><LineChart points={report.series.map((p) => ({ ts: p.ts, v: p.temperatureC }))} color="#f04438" unit="°C" /></div>
                <div><div style={{ fontWeight: 600, marginBottom: 8 }}>RPM</div><LineChart points={report.series.map((p) => ({ ts: p.ts, v: p.rpm }))} color="#12b76a" unit="rpm" /></div>
              </div>
            </div>
          )}
        </SectionCard>
      )}
    </div>
  );
}

export default PocSensor;

