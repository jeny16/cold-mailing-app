import React from 'react';
import { Table } from 'antd';

/** Shared project table with consistent framing and safe narrow-screen scrolling. */
export function CustomTable({ className = '', scroll, pagination, size = 'middle', ...props }) {
  let normalizedPagination = pagination;
  if (pagination && typeof pagination === 'object') {
    // If pageSize is provided without current and onChange, convert to defaultPageSize
    // so Ant Design's uncontrolled mode can freely change page sizes.
    if (pagination.pageSize && !pagination.onChange && pagination.current === undefined) {
      const { pageSize, ...rest } = pagination;
      normalizedPagination = {
        defaultPageSize: pageSize,
        ...rest,
      };
    }
  }

  const mergedPagination = normalizedPagination === false
    ? false
    : {
        position: ['bottomRight'],
        align: 'end',
        showSizeChanger: true,
        showQuickJumper: false,
        responsive: true,
        pageSizeOptions: ['8', '10', '20', '50', '100'],
        showTotal: (total, range) => (
          <span className="custom-table-total">
            {total > 0 ? (
              <>
                <strong>{range[0]}–{range[1]}</strong>
                <span>of</span>
                <strong>{total}</strong>
                <span>records</span>
              </>
            ) : (
              <span>0 records</span>
            )}
          </span>
        ),
        ...normalizedPagination,
      };

  return (
    <div className={`custom-table-shell ${className}`.trim()}>
      <Table
        {...props}
        size={size}
        scroll={scroll || { x: 'max-content' }}
        pagination={mergedPagination}
        className="custom-table"
      />
    </div>
  );
}

export default CustomTable;
