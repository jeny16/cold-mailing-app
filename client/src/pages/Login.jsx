import React, { useState } from 'react';
import { Button, Form, Input, Alert } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { AuthAPI, setToken } from '../services/api';

export function Login({ onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFinish = async ({ email, password }) => {
    try {
      setLoading(true);
      setError('');
      const res = await AuthAPI.login(email, password);
      setToken(res.token);
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to sign in. Is the server running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--app-bg)',
        padding: 24,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: 32,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: '#465fff',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 700,
              fontSize: 20,
            }}
          >
            J
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 20, color: 'var(--text-primary)' }}>JenyOS</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Private workspace · sign in</div>
          </div>
        </div>

        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

        <Form layout="vertical" onFinish={handleFinish} requiredMark={false} autoComplete="on">
          <Form.Item
            name="email"
            label="Email"
            rules={[{ required: true, type: 'email', message: 'Enter your email' }]}
          >
            <Input size="large" prefix={<MailOutlined />} autoComplete="username" autoFocus />
          </Form.Item>
          <Form.Item
            name="password"
            label="Password"
            rules={[{ required: true, message: 'Enter your password' }]}
          >
            <Input.Password size="large" prefix={<LockOutlined />} autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block loading={loading}>
            Sign in
          </Button>
        </Form>
      </div>
    </div>
  );
}

export default Login;

