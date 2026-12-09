import type { Metadata } from "next";
import { DiagramFrame, Flow, FlowNode, Arrow } from "@/components/docs/doc-diagram";
import {
  DocSection,
  P,
  InlineCode,
  CodeBlock,
  Callout,
  Steps,
  Step,
} from "@/components/docs/doc-ui";

export const metadata: Metadata = { title: "Triển khai · ZKVault" };

export default function DeployPage() {
  return (
    <DocSection id="trien-khai" title="Triển khai A-Z (PostgreSQL tự host)">
      <P>
        Toàn bộ quy trình từ con số 0 đến khi app chạy thật với máy chủ PostgreSQL
        riêng (VPS, Docker, Coolify hoặc Vercel). Chỉ cần đúng một biến môi trường
        bắt buộc là <InlineCode>DATABASE_URL</InlineCode>.
      </P>

      <DiagramFrame caption="Quy trình triển khai với PostgreSQL tự dựng.">
        <Flow>
          <FlowNode tone="plain">1. Chuẩn bị PostgreSQL 13+</FlowNode>
          <Arrow />
          <FlowNode tone="plain">2. Điền .env.local (DATABASE_URL)</FlowNode>
          <Arrow />
          <FlowNode tone="plain">3. Tự động migrate khi khởi động (hoặc pnpm db:migrate)</FlowNode>
          <Arrow />
          <FlowNode tone="muted">4. (Tùy chọn) Kéo dữ liệu cũ từ Supabase</FlowNode>
          <Arrow />
          <FlowNode tone="key">5. pnpm verify:db (kiểm tra E2E)</FlowNode>
          <Arrow />
          <FlowNode tone="plain">6. pnpm dev (local) &rarr; 7. Deploy HTTPS + cài PWA</FlowNode>
        </Flow>
      </DiagramFrame>

      <Steps>
        <Step n={1} title="Chuẩn bị cơ sở dữ liệu PostgreSQL">
          Dựng một database PostgreSQL 13+ (trên VPS, Docker, Coolify hoặc dịch vụ
          Postgres bất kỳ) và lấy chuỗi kết nối dạng{" "}
          <InlineCode>postgres://user:password@host:port/dbname?sslmode=require</InlineCode>.
        </Step>

        <Step n={2} title="Điền .env.local (chỉ 1 biến bắt buộc)">
          Sao chép <InlineCode>.env.example</InlineCode> thành{" "}
          <InlineCode>.env.local</InlineCode> rồi điền:
          <CodeBlock>{`DATABASE_URL=postgres://<db-user>:<db-password>@<host>:5432/<db-name>?sslmode=require

# Để false (mặc định) với chứng chỉ SSL tự ký trên VPS/Docker; đổi true nếu dùng CA chuẩn
DATABASE_SSL_STRICT=false`}</CodeBlock>
          <InlineCode>DATABASE_URL</InlineCode> chỉ chạy phía server (không có tiền
          tố <InlineCode>NEXT_PUBLIC_</InlineCode>) nên không bao giờ lọt xuống trình
          duyệt. <strong>Email vault không phải biến env</strong> - bạn nhập trực
          tiếp trên màn hình khóa.
        </Step>

        <Step n={3} title="Tự động chạy schema migration">
          Khi khởi chạy server Next.js (<InlineCode>pnpm dev</InlineCode> hoặc{" "}
          <InlineCode>pnpm start</InlineCode>), hook{" "}
          <InlineCode>instrumentation.ts</InlineCode> sẽ tự động xin khóa{" "}
          <InlineCode>pg_advisory_lock</InlineCode> và áp dụng mọi file SQL mới trong{" "}
          <InlineCode>db/migrations/</InlineCode>. Bạn cũng có thể chạy chủ động qua
          CLI:
          <CodeBlock>{`pnpm db:migrate`}</CodeBlock>
        </Step>

        <Step n={4} title="Chuyển dữ liệu từ Supabase cũ (tùy chọn)">
          Nếu đang có sẵn tài khoản và dữ liệu trên Supabase cũ, thêm tạm biến{" "}
          <InlineCode>SUPABASE_DB_URL</InlineCode> vào{" "}
          <InlineCode>.env.local</InlineCode> rồi chạy thử và chuyển thật:
          <CodeBlock>{`pnpm db:migrate:supabase --dry-run
pnpm db:migrate:supabase`}</CodeBlock>
          Script sẽ sao chép toàn bộ <InlineCode>auth.users</InlineCode> (giữ nguyên
          hash bcrypt), <InlineCode>vault_config</InlineCode> và{" "}
          <InlineCode>vault_items</InlineCode> trong một transaction duy nhất. Sau
          khi chuyển xong, bạn đăng nhập lại bằng đúng email và master password cũ,
          rồi xóa <InlineCode>SUPABASE_DB_URL</InlineCode> khỏi{" "}
          <InlineCode>.env.local</InlineCode>.
        </Step>

        <Step n={5} title="Kiểm tra engine trực tiếp (live)">
          Chạy smoke-test đầu cuối với tài khoản nháp (tự động dọn sạch sau khi chạy):
          <CodeBlock>{`pnpm verify:db`}</CodeBlock>
          Phải qua đủ các bước PASS: migrate, tạo vault + bcrypt, mở khóa master và
          recovery key, xoay master password nguyên tử, mã hóa CRUD và cô lập user.
        </Step>

        <Step n={6} title="Chạy local">
          <CodeBlock>{`pnpm install
pnpm dev   # http://localhost:3000`}</CodeBlock>
          Mở trình duyệt, nhập email + tạo hoặc mở khóa vault, lưu kỹ 24 từ recovery.
        </Step>

        <Step n={7} title="Deploy lên VPS / Docker / Coolify / Vercel">
          Đẩy code lên GitHub, khai báo biến môi trường{" "}
          <InlineCode>DATABASE_URL</InlineCode> (và{" "}
          <InlineCode>DATABASE_SSL_STRICT</InlineCode> nếu cần) trên nền tảng host.
          Chạy <InlineCode>pnpm build</InlineCode> rồi{" "}
          <InlineCode>pnpm start</InlineCode>. Sau khi có domain HTTPS, mở app và bấm{" "}
          <strong>Install</strong> (Add to Home Screen) để cài như PWA.
        </Step>
      </Steps>

      <Callout tone="warn" title="Đừng commit .env.local">
        File <InlineCode>.env.local</InlineCode> chứa mật khẩu PostgreSQL và đã được
        gitignore. Chỉ commit <InlineCode>.env.example</InlineCode> và cấu hình biến
        thật trực tiếp trên môi trường triển khai.
      </Callout>
    </DocSection>
  );
}
