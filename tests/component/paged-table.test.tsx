import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PagedTable } from '@/components/ui/pagination';

const rows = Array.from({ length: 23 }, (_, i) => (
  <tr key={i}>
    <td>row {i + 1}</td>
  </tr>
));

afterEach(cleanup);

describe('PagedTable', () => {
  it('shows one page of rows with a count, and moves between pages', () => {
    render(<PagedTable head={['Name']} rows={rows} pageSize={10} noun="entries" />);
    expect(screen.getAllByRole('row')).toHaveLength(11); // header + 10
    expect(screen.getByText('row 1')).toBeInTheDocument();
    expect(screen.queryByText('row 11')).toBeNull();
    expect(screen.getByText(/of/).textContent).toContain('1–10');

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(screen.getAllByRole('row')).toHaveLength(4); // header + rows 21–23
    expect(screen.getByText('row 23')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(screen.getByText('row 11')).toBeInTheDocument();
  });

  it('resets to page 1 when the page size changes', () => {
    render(<PagedTable head={['Name']} rows={rows} pageSize={10} />);
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '25' } });
    expect(screen.getAllByRole('row')).toHaveLength(24);
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });

  it('says "latest" when the list reached its query cap', () => {
    render(<PagedTable head={['Name']} rows={rows} pageSize={10} noun="days" limit={23} />);
    expect(screen.getByText(/of the latest/)).toBeInTheDocument();
  });
});
