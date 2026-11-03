import React from 'react';
import { Tag } from 'antd';
import {
  LaptopOutlined,
  CheckCircleOutlined,
  BellOutlined,
  SendOutlined,
} from '@ant-design/icons';

/**
 * Standard TailAdmin Page Container
 * Enforces 24px (--space-6) vertical rhythm between header, KPIs, toolbar, and main sections.
 */
export function PageContainer({ children, className = '' }) {
  return <div className={`jenyos-page ${className}`.trim()}>{children}</div>;
}

/**
 * Standard TailAdmin Page Header
 */
export function PageHeader({ eyebrow, title, badge, subtitle, actions }) {
  return (
    <div className="jenyos-page-header">
      <div className="jenyos-page-heading">
        {eyebrow && <span className="jenyos-eyebrow">{eyebrow}</span>}
        <div className="jenyos-title-row">
          <h1 className="jenyos-page-title">{title}</h1>
          {badge !== undefined && badge !== null && (
            <span className="jenyos-count-pill">{badge}</span>
          )}
        </div>
        {subtitle && <p className="jenyos-page-subtitle">{subtitle}</p>}
      </div>

      {actions && <div className="jenyos-actions-bar">{actions}</div>}
    </div>
  );
}

/**
 * TailAdmin KPI Metric Grid & Card
 * Matches demo.tailadmin.com metric card layout:
 * - Top: 48x48 rounded-xl icon container
 * - Bottom: Left (Label + 30px Value), Right (Rounded-full Pill Badge)
 */
export function KpiGrid({ children, columns = 4 }) {
  const colClass = columns === 3 ? 'cols-3' : 'cols-4';
  return <div className={`jenyos-kpi-grid ${colClass}`}>{children}</div>;
}

export function KpiCard({
  label,
  value,
  meta,
  icon,
  active = false,
  onClick,
  tone = 'default', // 'default' | 'brand' | 'success' | 'warning' | 'danger' | 'info'
}) {
  const badgeTones = {
    default: { bg: 'var(--surface-muted)', color: 'var(--text-secondary)' },
    brand: { bg: 'var(--brand-subtle)', color: 'var(--brand-text)' },
    success: { bg: 'var(--status-success-bg)', color: 'var(--status-success-text)' },
    warning: { bg: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' },
    danger: { bg: 'var(--status-danger-bg)', color: 'var(--status-danger-text)' },
    info: { bg: 'var(--status-info-bg)', color: 'var(--status-info-text)' },
  };

  const fallbackIcons = {
    brand: <LaptopOutlined />,
    warning: <BellOutlined />,
    success: <SendOutlined />,
    info: <CheckCircleOutlined />,
    danger: <BellOutlined />,
    default: <LaptopOutlined />,
  };

  const resolvedIcon = icon || fallbackIcons[tone] || <LaptopOutlined />;
  const badgeStyle = badgeTones[tone] || badgeTones.default;

  return (
    <div
      className={`jenyos-kpi-card ${onClick ? 'clickable' : ''} ${active ? 'active' : ''}`.trim()}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="jenyos-kpi-icon-box">{resolvedIcon}</div>

      <div className="jenyos-kpi-bottom">
        <div>
          <span className="jenyos-kpi-label">{label}</span>
          <div className="jenyos-kpi-value">{value}</div>
        </div>

        {meta && (
          <span
            className="jenyos-kpi-badge"
            style={{ background: badgeStyle.bg, color: badgeStyle.color }}
          >
            {meta}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Filter & Search Toolbar
 */
export function FilterToolbar({ left, right, pills }) {
  return (
    <div className="jenyos-toolbar">
      <div className="jenyos-toolbar-row">
        <div className="jenyos-toolbar-group">{left}</div>
        {right && <div className="jenyos-toolbar-group">{right}</div>}
      </div>
      {pills && <div className="jenyos-filter-pills">{pills}</div>}
    </div>
  );
}

/**
 * Section Card (TailAdmin rounded-2xl card container)
 */
export function SectionCard({
  title,
  subtitle,
  badge,
  actions,
  children,
  noPadding = false,
  style = {},
}) {
  return (
    <div
      className="jenyos-card"
      style={{
        ...(noPadding ? { padding: 0, overflow: 'hidden' } : {}),
        ...style,
      }}
    >
      {(title || actions) && (
        <div
          className="jenyos-card-header"
          style={
            noPadding
              ? {
                  padding: 'var(--space-5) var(--space-6)',
                  marginBottom: 0,
                  borderBottom: '1px solid var(--border)',
                }
              : {}
          }
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              {title && <h2 className="jenyos-card-title">{title}</h2>}
              {badge !== undefined && badge !== null && (
                <Tag
                  style={{
                    margin: 0,
                    fontWeight: 600,
                    borderRadius: 9999,
                    background: 'var(--brand-subtle)',
                    color: 'var(--brand-text)',
                    border: 0,
                    padding: '1px 10px',
                  }}
                >
                  {badge}
                </Tag>
              )}
            </div>
            {subtitle && <p className="jenyos-card-subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="jenyos-actions-bar">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
