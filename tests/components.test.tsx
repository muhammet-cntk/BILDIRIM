import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NotificationPreview } from '@/components/dashboard/NotificationPreview';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/validation/settings';

describe('NotificationPreview', () => {
  it('renders masked customer name and demo badge when in demo mode', () => {
    render(<NotificationPreview settings={DEFAULT_NOTIFICATION_SETTINGS} isDemoMode={true} />);

    expect(screen.getByText(/Ayşe K\./)).toBeInTheDocument();
    expect(screen.getByText('Demo')).toBeInTheDocument();
  });

  it('hides preview on mobile viewport when show_on_mobile is false', () => {
    render(
      <NotificationPreview
        settings={{ ...DEFAULT_NOTIFICATION_SETTINGS, show_on_mobile: false }}
        isDemoMode={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Mobil/i }));
    expect(screen.getByText(/Mobilde gösterim kapalı/i)).toBeInTheDocument();
  });
});
