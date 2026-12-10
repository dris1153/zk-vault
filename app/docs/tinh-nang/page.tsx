import type { Metadata } from "next";
import {
  DocSection,
  H3,
  InlineCode,
  Callout,
  Bullets,
} from "@/components/docs/doc-ui";

export const metadata: Metadata = { title: "Hướng dẫn dùng · ZKVault" };

export default function HowToPage() {
  return (
    <DocSection id="huong-dan" title="Hướng dẫn dùng">
      <H3>Màn hình Mã 2FA (mặc định)</H3>
      <Bullets>
        <li>
          Mở khóa vault là vào thẳng tab <strong>Mã 2FA</strong>, hiển thị cả mục{" "}
          <InlineCode>Mã 2FA</InlineCode> độc lập lẫn các mục Đăng nhập có{" "}
          <InlineCode>totp_secret</InlineCode>.
        </li>
        <li>
          <strong>Chạm vào thẻ</strong> để copy mã 6 số vào clipboard kèm thanh
          đếm ngược tự xóa.
        </li>
        <li>
          Khi còn &le; 5 giây trước khi đổi mã, vòng đếm và chữ chuyển đỏ kèm dòng{" "}
          <strong>Tiếp theo: xxx xxx</strong> để bạn kịp chuẩn bị.
        </li>
        <li>
          Bấm nút <strong>Ghim</strong> trong menu <InlineCode>⋯</InlineCode> để
          đưa các tài khoản hay dùng lên đầu danh sách.
        </li>
        <li>
          Có thể bật <strong>Ẩn mã 2FA nơi công cộng</strong> trong{" "}
          <InlineCode>Cài đặt &rarr; Bảo mật</InlineCode>: mã sẽ được làm mờ, chạm
          lần 1 để xem, chạm lần 2 để copy.
        </li>
        <li>
          Trên máy tính, gõ phím bất kỳ để tìm ngay, dùng các phím mũi tên chọn
          thẻ trong lưới 2-3 cột, <InlineCode>Enter</InlineCode> để copy và{" "}
          <InlineCode>Esc</InlineCode> để xóa tìm kiếm.
        </li>
      </Bullets>

      <H3>Import từ Google Authenticator</H3>
      <Bullets>
        <li>
          Trong Google Authenticator, chọn{" "}
          <InlineCode>Transfer accounts &rarr; Export accounts</InlineCode> để hiện
          mã QR.
        </li>
        <li>
          Tại ZKVault, bấm <InlineCode>Import GA</InlineCode> (hoặc vào{" "}
          <InlineCode>Cài đặt &rarr; Sao lưu &rarr; Import 2FA</InlineCode>), quét
          lần lượt các mã QR (hỗ trợ xuất nhiều QR) hoặc chọn ảnh QR.
        </li>
        <li>
          App tự phát hiện tài khoản trùng secret và bỏ qua các mã HOTP/MD5 không
          hỗ trợ trước khi lưu hàng loạt về vault.
        </li>
      </Bullets>

      <H3>Tab Vault: danh sách &amp; xem chi tiết</H3>
      <Bullets>
        <li>
          Chuyển sang tab <strong>Vault</strong> ở thanh bên (desktop) hoặc thanh
          dưới cùng (mobile) để quản lý cả 7 loại mục: Đăng nhập, Mã 2FA, Ví
          crypto, SSH Key, Database, Ghi chú, API Key.
        </li>
        <li>
          <strong>Bố cục Lưới gọn &amp; Sheet chi tiết bên phải:</strong> mặc định
          hiển thị dạng lưới thẻ gọn tự co giãn theo màn hình (có nút chuyển nhanh{" "}
          <strong>Lưới / Danh sách</strong> cạnh nút <InlineCode>Lọc</InlineCode>).
          Sheet chi tiết chỉ trượt mở bên phải khi bạn bấm vào một mục; bấm thẻ
          khác để đổi nhanh 1 chạm, hoặc bấm lại thẻ đang mở / vùng trống /{" "}
          <InlineCode>Esc</InlineCode> để đóng.
        </li>
        <li>
          <strong>Copy nhanh 1 chạm (Desktop &amp; Mobile):</strong> trên máy tính,
          rê chuột vào mỗi thẻ hoặc hàng để bấm copy nhanh{" "}
          <strong>tài khoản</strong>, <strong>mật khẩu/key</strong>,{" "}
          <strong>mã 2FA</strong>, <strong>Connection URI</strong> hoặc{" "}
          <strong>lệnh SSH</strong>; phím tắt <InlineCode>c</InlineCode> (bí mật
          chính), <InlineCode>u</InlineCode> (tài khoản),{" "}
          <InlineCode>t</InlineCode> (mã 2FA). Trên điện thoại, nút copy bí mật
          chính hiện ngay 1 chạm trên thẻ, màn chi tiết có thanh nút copy nhanh
          cho Đăng nhập / Ví / Database và các hộp thoại mở dạng Bottom Sheet
          thuận ngón cái.
        </li>
        <li>
          Dùng thanh chip theo loại ở trên và nút <InlineCode>Lọc</InlineCode> để
          lọc theo nền tảng/engine/service, tag (Bất kỳ / Tất cả), Yêu thích, Có
          2FA và thứ tự sắp xếp.
        </li>
        <li>
          <strong>Thêm mục đúng ngữ cảnh:</strong> bấm{" "}
          <InlineCode>+ Thêm mục</InlineCode>, nút giữa khung trống hoặc nhấn phím{" "}
          <InlineCode>N</InlineCode> trên máy tính để mở form chọn sẵn đúng loại mục
          của tab đang xem (ở tab <strong>Yêu thích</strong> sẽ tự bật sẵn dấu sao).
        </li>
        <li>
          <strong>Nền tảng Self-hosted &amp; domain riêng:</strong> các nền tảng tự
          host như <InlineCode>Coolify</InlineCode>, <InlineCode>Cloud Mail</InlineCode>,{" "}
          <InlineCode>pgAdmin</InlineCode>, <InlineCode>Portainer</InlineCode>,{" "}
          <InlineCode>n8n</InlineCode>, <InlineCode>Grafana</InlineCode>,{" "}
          <InlineCode>MinIO</InlineCode>... tự mở
          ô nhập domain riêng trong khi vẫn giữ nguyên logo hãng và bộ lọc nền tảng.
        </li>
        <li>
          <strong>Preset API Key &amp; khối .env:</strong> hỗ trợ chọn sẵn mẫu{" "}
          <InlineCode>Google OAuth</InlineCode> (Client ID / Client Secret / Redirect
          URI), <InlineCode>X (Twitter) App</InlineCode> (Consumer Key / Secret /
          Bearer Token), Bot, S3/R2, Payment Gateway, thêm trường tùy chỉnh động, dán
          nhanh khối <InlineCode>.env</InlineCode> và bấm{" "}
          <InlineCode>Copy dạng .env</InlineCode> trong màn chi tiết.
        </li>
        <li>
          <strong>Tiện ích Database, SSH &amp; Ví Crypto:</strong> dán nhanh{" "}
          <InlineCode>Connection URI</InlineCode> để tự tách thông tin kết nối và
          copy lại URI 1 chạm; nhập khóa SSH trực tiếp từ file cục bộ (
          <InlineCode>.pem</InlineCode> / <InlineCode>id_ed25519</InlineCode>) kèm
          copy lệnh <InlineCode>ssh</InlineCode>; chọn nhanh mạng Ví Crypto kèm gợi ý
          đường dẫn derivation chuẩn.
        </li>
      </Bullets>

      <Callout title="Tự xóa clipboard">
        Sau khi copy, clipboard tự xóa sau 10-30 giây (chỉnh trong Cài đặt) kèm
        đếm ngược. Nếu lúc đó bạn đang ở app khác, nó sẽ xóa ngay khi bạn quay
        lại tab.
      </Callout>

      <H3>Mở khóa sinh trắc &amp; tự khóa</H3>
      <Bullets>
        <li>
          Bật trong <InlineCode>Cài đặt &rarr; Bảo mật</InlineCode>. Khi đã đăng
          ký sinh trắc, màn hình khóa sẽ tự gợi ý prompt vân tay / Face / Windows
          Hello ngay khi mở app (hoặc bấm nút sinh trắc nếu trình duyệt yêu cầu
          thao tác chạm).
        </li>
        <li>
          <strong>Khóa khi ẩn tab:</strong> mặc định chờ <strong>1 phút</strong>{" "}
          sau khi bạn chuyển sang app khác để kịp dán mã 2FA (có thể chỉnh thành
          Ngay lập tức, 30 giây, 5 phút hoặc Tắt).
        </li>
      </Bullets>

      <H3>Kiểm tra bảo mật (mật khẩu)</H3>
      <Bullets>
        <li>
          Bấm <InlineCode>Kiểm tra bảo mật</InlineCode> để quét mật khẩu{" "}
          <strong>trùng lặp</strong>, <strong>yếu</strong>, <strong>cũ</strong>,
          và tùy chọn đối chiếu dữ liệu rò rỉ HIBP (mặc định tắt).
        </li>
      </Bullets>

      <H3>Workspace chung &amp; mời thành viên</H3>
      <Bullets>
        <li>
          Kho <strong>Cá nhân</strong> luôn tách biệt và mã hóa riêng bằng DEK cá
          nhân. Bạn có thể tạo không giới hạn <strong>Workspace chung</strong>{" "}
          (ví dụ Công ty, Gia đình, DevOps) từ bộ chọn ở góc trên thanh bên (hoặc
          thanh đầu trên điện thoại).
        </li>
        <li>
          <strong>Mời thành viên theo email:</strong> Owner nhập email tài khoản
          ZKVault của đồng đội, đối chiếu mã vân tay khóa công khai rồi gửi lời
          mời ngay trong app (không cần SMTP). Người được mời chỉ cần mở app và
          bấm <strong>Chấp nhận</strong>.
        </li>
        <li>
          <strong>3 mức phân quyền:</strong> <InlineCode>Owner</InlineCode> (quản
          trị thành viên, đổi tên, xóa workspace), <InlineCode>Editor</InlineCode>{" "}
          (thêm/sửa/xóa/di chuyển mục), và <InlineCode>Chỉ xem</InlineCode> (chỉ
          xem và copy mã/mật khẩu).
        </li>
        <li>
          <strong>Mã 2FA tổng hợp:</strong> khi bạn tham gia ít nhất 1 workspace
          chung, tab <strong>Mã 2FA</strong> hiện thêm bộ chuyển{" "}
          <InlineCode>Kho hiện tại | Tất cả</InlineCode> để xem gộp toàn bộ mã
          2FA kèm nhãn workspace.
        </li>
        <li>
          <strong>Di chuyển / sao chép mục:</strong> trong chi tiết mục, bấm nút
          chuyển kho để mã hóa lại và di chuyển hoặc sao chép mục giữa kho Cá nhân
          và các workspace bạn có quyền chỉnh sửa.
        </li>
      </Bullets>
    </DocSection>
  );
}
