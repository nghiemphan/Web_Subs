import { Page } from '@/components/Page';
import { CharPicker, QrMaker } from './Tools';

export const metadata = { title: 'Công cụ miễn phí' };

export default function ToolsPage() {
  return (
    <Page title="Công cụ miễn phí">
      <div className="two">
        <div className="panel"><h2>Tạo mã QR</h2><QrMaker /></div>
        <div className="panel"><h2>Ký tự đặc biệt</h2><CharPicker /></div>
      </div>
    </Page>
  );
}
