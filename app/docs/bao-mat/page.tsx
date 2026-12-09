import type { Metadata } from "next";
import {
  DiagramFrame,
  Flow,
  FlowNode,
  Arrow,
  Branch,
  Legend,
} from "@/components/docs/doc-diagram";
import {
  DocSection,
  H3,
  P,
  InlineCode,
  Callout,
  Bullets,
} from "@/components/docs/doc-ui";

export const metadata: Metadata = { title: "Bảo mật · ZKVault" };

export default function SecurityPage() {
  return (
    <DocSection id="bao-mat" title="Bảo mật">
      <H3>Mã hóa kiểu phong bì (envelope)</H3>
      <P>
        Một khóa dữ liệu ngẫu nhiên 256-bit (<InlineCode>DEK</InlineCode>) mã hóa
        mọi mục bằng AES-256-GCM. DEK được bọc lại bởi hai khóa khác nhau: một dẫn
        từ master password (qua Argon2id), một dẫn từ recovery key 24 từ. Đổi master
        chỉ cần bọc lại DEK trong một SQL transaction duy nhất, không phải mã hóa
        lại toàn bộ dữ liệu.
      </P>

      <DiagramFrame caption="authSecret (khóa đăng nhập API) dẫn từ master + email, tách biệt hoàn toàn với KEK.">
        <Flow>
          <Branch>
            <FlowNode tone="plain">Master password</FlowNode>
            <FlowNode tone="plain">Recovery key (24 từ)</FlowNode>
          </Branch>
          <Arrow label="Argon2id (KDF)" />
          <Branch>
            <FlowNode tone="key">KEK_master</FlowNode>
            <FlowNode tone="key">KEK_recovery</FlowNode>
          </Branch>
          <Arrow label="bọc (wrap) DEK" />
          <FlowNode tone="key">DEK - khóa dữ liệu 256-bit (chỉ ở RAM)</FlowNode>
          <Arrow label="AES-256-GCM, mỗi mục 1 IV ngẫu nhiên" />
          <FlowNode tone="cipher">
            Ciphertext &#123; iv, ct &#125; &rarr; /api/vault &rarr; PostgreSQL
          </FlowNode>
        </Flow>
        <Legend />
      </DiagramFrame>

      <H3>Thuật toán</H3>
      <Bullets>
        <li>
          <InlineCode>Argon2id</InlineCode> (64 MiB, 3 vòng) biến mật khẩu thành
          khóa, chống brute-force mạnh.
        </li>
        <li>
          <InlineCode>AES-256-GCM</InlineCode> mã hóa từng mục; auth tag tự động từ
          chối nếu dữ liệu bị sửa hoặc sai khóa.
        </li>
        <li>
          Recovery key theo chuẩn <InlineCode>BIP39</InlineCode> (24 từ tiếng Anh).
        </li>
      </Bullets>

      <H3>Định danh: email làm salt</H3>
      <P>
        Khóa đăng nhập gửi lên API được dẫn từ master + email:{" "}
        <InlineCode>authSecret = Argon2id(master, salt = SHA-256(email))</InlineCode>
        . Server chỉ lưu bản băm <InlineCode>bcrypt</InlineCode> của{" "}
        <InlineCode>authSecret</InlineCode> và cấp phiên bằng cookie{" "}
        <InlineCode>HttpOnly</InlineCode> (DB chỉ lưu mã băm SHA-256 của token).
        Email <strong>không phải biến môi trường</strong>: bạn nhập ở lần đăng nhập
        đầu, app nhớ trong localStorage và điền sẵn lần sau.
      </P>

      <DiagramFrame caption="DEK chỉ tồn tại trong RAM của trình duyệt khi vault đang mở.">
        <Flow>
          <FlowNode tone="plain">Master password + email</FlowNode>
          <Arrow label="Argon2id (salt = SHA-256(email))" />
          <FlowNode tone="key">authSecret &rarr; POST /api/auth/login (HttpOnly cookie)</FlowNode>
          <Arrow label="trả về vault_config (ciphertext)" />
          <FlowNode tone="key">KEK_master &rarr; unwrap DEK</FlowNode>
          <Arrow label="tải + giải mã trong RAM" />
          <FlowNode tone="plain">Danh sách mục đã giải mã</FlowNode>
        </Flow>
      </DiagramFrame>

      <Callout title="Vì sao salt lấy từ email?">
        Nếu salt đăng nhập nằm trong cấu hình thì có nghịch lý con-gà-quả-trứng:
        phải đăng nhập mới đọc được cấu hình, nhưng phải có salt mới đăng nhập được.
        Lấy salt từ email (công khai, chỉ dùng làm salt) phá vỡ vòng lặp đó. Bảo mật
        không đổi vì khóa thật sự bảo vệ dữ liệu là KEK với salt ngẫu nhiên trong DB.
      </Callout>

      <H3>Ranh giới với máy chủ</H3>
      <Bullets>
        <li>
          <strong>Chỉ ciphertext:</strong> API Next.js và PostgreSQL chỉ nhận dữ
          liệu đã mã hóa; hai cột công khai duy nhất trên mỗi mục là{" "}
          <InlineCode>type</InlineCode> (bao gồm <InlineCode>authenticator</InlineCode>{" "}
          để đếm/lọc loại mục) và <InlineCode>favorite</InlineCode> (để ghim/lọc
          yêu thích). Mọi bí mật, issuer, tài khoản và seed TOTP đều nằm trong phần
          mã hóa.
        </li>
        <li>
          <strong>Cô lập phiên nghiêm ngặt:</strong> mọi truy vấn đều lọc cứng theo{" "}
          <InlineCode>user_id</InlineCode> từ phiên <InlineCode>HttpOnly</InlineCode>{" "}
          cookie (kèm kiểm tra same-origin và <InlineCode>Cache-Control: no-store</InlineCode>
          ). Khóa vault sẽ xóa sạch RAM và thu hồi phiên trên máy chủ.
        </li>
        <li>
          <strong>Không plaintext qua server:</strong> mọi lớp mã hóa/giải mã chỉ
          chạy trên trình duyệt; <InlineCode>pnpm guard</InlineCode> chặn tuyệt đối
          import lớp crypto/vault vào <InlineCode>app/api</InlineCode>,{" "}
          <InlineCode>lib/server</InlineCode>, <InlineCode>instrumentation.ts</InlineCode>{" "}
          hoặc Server Component.
        </li>
      </Bullets>

      <H3>Workspace chung &amp; trao đổi khóa ECDH</H3>
      <Bullets>
        <li>
          <strong>Khóa riêng theo từng workspace (WK):</strong> mỗi workspace chung
          có một khóa AES-256-GCM ngẫu nhiên độc lập (<InlineCode>WK</InlineCode>)
          mã hóa cả tên workspace (<InlineCode>encrypted_meta</InlineCode>) lẫn toàn
          bộ mục bên trong. DEK cá nhân không bao giờ bị chia sẻ.
        </li>
        <li>
          <strong>Cặp khóa chia sẻ ECDH P-256:</strong> mỗi tài khoản có một cặp
          khóa P-256 (khóa công khai lưu dạng SPKI để người khác mời, khóa bí mật
          được mã hóa bằng DEK và chỉ nạp vào RAM với <InlineCode>extractable: false</InlineCode>).
        </li>
        <li>
          <strong>Mời zero-knowledge:</strong> khi mời thành viên, trình duyệt tạo
          cặp khóa tạm (ephemeral ECDH), dẫn khóa bọc qua{" "}
          <InlineCode>HKDF-SHA256</InlineCode> gắn cứng với{" "}
          <InlineCode>workspaceId</InlineCode>, rồi bọc <InlineCode>WK</InlineCode>{" "}
          bằng AES-256-GCM. Khi chấp nhận, người nhận giải bọc và bọc lại{" "}
          <InlineCode>WK</InlineCode> bằng DEK cá nhân của chính họ.
        </li>
        <li>
          <strong>Xoay vòng khóa nguyên tử khi xóa thành viên:</strong> xóa một
          thành viên tự động tạo khóa <InlineCode>WK_new</InlineCode>, mã hóa lại
          toàn bộ mục và tên workspace, bọc lại <InlineCode>WK_new</InlineCode>{" "}
          cho các thành viên còn lại và ghi trong một SQL transaction duy nhất
          (<InlineCode>key_version + 1</InlineCode>). Thành viên đã bị xóa không
          thể giải mã bất kỳ cập nhật nào về sau.
        </li>
      </Bullets>

      <H3>Mô hình đe dọa (thành thật)</H3>
      <Callout tone="warn" title="Lộ master password = lộ toàn bộ">
        Master dẫn ra CẢ authSecret (đăng nhập) lẫn KEK_master (mở khóa DEK), nên ai
        có master + email (email gần như công khai) là vào được hết. Sinh trắc và
        2FA chỉ là tiện ích, KHÔNG phải lớp bảo vệ thứ hai cho vault. Recovery key là
        một gốc tin cậy thứ hai (lộ master HOẶC recovery key đều dẫn tới toàn bộ).
      </Callout>
      <Bullets>
        <li>
          <strong>Trong tầm (đã giảm thiểu):</strong> lộ DB PostgreSQL, nghe lén
          đường truyền, lộ bản sao lưu DB - tất cả chỉ thấy bản băm bcrypt và
          ciphertext AES-256-GCM.
        </li>
        <li>
          <strong>Ngoài tầm:</strong> thiết bị dính keylogger/malware; chuỗi cung
          ứng web (mã độc phục vụ từ host - giảm thiểu bằng CSP khóa cứng{" "}
          <InlineCode>connect-src</InlineCode>, pin deps, tự host, PWA ghim code);
          mất cả master và recovery key.
        </li>
      </Bullets>
    </DocSection>
  );
}
