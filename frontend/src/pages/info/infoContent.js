
import { t } from '../../i18n/index.js';

/**
 * Nội dung các trang thông tin ở chân trang (footer). Mỗi trang gồm tiêu đề, mô tả ngắn và các mục.
 * Một mục có thể có: paragraphs (đoạn văn), bullets (gạch đầu dòng), links ({ to, label }).
 */
export const INFO_PAGES = {
  about: {
    title: t('Giới thiệu thương hiệu'),
    intro:
      t('Delta Sport là hệ sinh thái trang thiết bị, phụ kiện và trang phục thể thao chính hãng, dành riêng cho người chơi thể thao nghiêm túc.'),
    sections: [
      {
        heading: t('Chúng tôi là ai'),
        paragraphs: [
          t('Delta Sport ra đời với mục tiêu giúp người chơi tiếp cận sản phẩm thể thao chính hãng với giá minh bạch và dịch vụ hậu mãi rõ ràng. Từ cầu lông, bóng đá, tennis đến chạy bộ và tập luyện thể lực, mỗi sản phẩm đều được chọn lọc từ các thương hiệu uy tín.'),
        ],
      },
      {
        heading: t('Cam kết của Delta Sport'),
        bullets: [
          t('100% sản phẩm chính hãng, phát hiện hàng giả được hoàn tiền theo chính sách của cửa hàng.'),
          t('Giao hàng toàn quốc, cho phép đồng kiểm tra hàng khi nhận.'),
          t('Đổi trả trong 7 ngày kể từ khi nhận hàng đối với sản phẩm đủ điều kiện.'),
          t('Hỗ trợ khách hàng qua hotline 1900 6868.'),
        ],
      },
      {
        heading: t('Danh mục sản phẩm'),
        paragraphs: [t('Giày, quần áo, vợt, bóng, phụ kiện và dụng cụ tập luyện cho nhiều môn thể thao.')],
        links: [{ to: '/products', label: t('Khám phá sản phẩm') }],
      },
    ],
  },
  stores: {
    title: t('Hệ thống cửa hàng'),
    intro: t('Bạn có thể đến trực tiếp cửa hàng để xem sản phẩm, thử size và nhận hỗ trợ từ nhân viên.'),
    sections: [
      {
        heading: t('Cửa hàng chính'),
        bullets: [
          t('Địa chỉ: Số 12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP. Hồ Chí Minh.'),
          'Hotline: 1900 6868.',
          t('Giờ mở cửa: 8:00 – 21:30 mỗi ngày.'),
        ],
      },
      {
        heading: t('Mua hàng online'),
        paragraphs: [
          t('Nếu chưa tiện đến cửa hàng, bạn có thể đặt hàng trực tuyến và nhận hàng tại nhà. Đơn hàng được giao qua các đơn vị vận chuyển đối tác (GHN, GHTK).'),
        ],
        links: [{ to: '/products', label: t('Mua sắm ngay') }],
      },
    ],
  },
  careers: {
    title: t('Tuyển dụng'),
    intro: t('Cùng Delta Sport xây dựng trải nghiệm mua sắm thể thao tốt nhất cho cộng đồng người chơi.'),
    sections: [
      {
        heading: t('Vì sao chọn Delta Sport'),
        bullets: [
          t('Môi trường trẻ, năng động, khuyến khích sáng kiến.'),
          t('Chế độ đãi ngộ minh bạch, ưu đãi mua sắm cho nhân viên.'),
          t('Cơ hội học hỏi và phát triển cùng đội ngũ.'),
        ],
      },
      {
        heading: t('Vị trí thường tuyển'),
        bullets: [t('Nhân viên bán hàng và tư vấn sản phẩm'), t('Nhân viên kho và đóng gói'), t('Chăm sóc khách hàng'), t('Marketing và nội dung')],
      },
      {
        heading: t('Ứng tuyển'),
        paragraphs: [
          t('Hiện chưa có tin tuyển dụng cụ thể. Bạn có thể gửi hồ sơ (CV) kèm vị trí mong muốn đến hotline 1900 6868 hoặc đến trực tiếp cửa hàng chính để được tiếp nhận.'),
        ],
      },
    ],
  },
  privacy: {
    title: t('Chính sách bảo mật'),
    intro: t('Delta Sport tôn trọng và bảo vệ thông tin cá nhân của khách hàng.'),
    sections: [
      {
        heading: t('Thông tin chúng tôi thu thập'),
        bullets: [
          t('Thông tin tài khoản: họ tên, email, số điện thoại.'),
          t('Thông tin giao hàng: địa chỉ nhận hàng.'),
          t('Thông tin đơn hàng và lịch sử mua sắm.'),
        ],
      },
      {
        heading: t('Mục đích sử dụng'),
        bullets: [
          t('Xử lý đơn hàng, giao hàng và chăm sóc sau bán.'),
          t('Gửi thông báo về đơn hàng, khuyến mãi (bạn có thể tắt nhận khuyến mãi).'),
          t('Cải thiện chất lượng dịch vụ và phòng chống gian lận.'),
        ],
      },
      {
        heading: t('Thanh toán'),
        paragraphs: [
          t('Delta Sport không lưu số thẻ, mật khẩu hay mã xác thực (OTP) của ngân hàng. Việc nhập thông tin thanh toán được thực hiện trực tiếp trên cổng VNPay.'),
        ],
      },
      {
        heading: t('Chia sẻ thông tin'),
        paragraphs: [
          t('Thông tin chỉ được chia sẻ với đơn vị vận chuyển và cổng thanh toán ở mức cần thiết để hoàn tất đơn hàng, hoặc khi có yêu cầu của cơ quan có thẩm quyền.'),
        ],
      },
      {
        heading: t('Quyền của bạn'),
        paragraphs: [t('Bạn có thể xem và cập nhật thông tin, đổi mật khẩu, quản lý thiết bị đăng nhập trong mục Tài khoản.')],
        links: [{ to: '/account/profile', label: t('Đến trang tài khoản') }],
      },
    ],
  },
  returns: {
    title: t('Chính sách đổi trả & bảo hành'),
    intro: t('Đổi trả nhanh chóng, minh bạch trong 7 ngày kể từ khi bạn nhận hàng.'),
    sections: [
      {
        heading: t('Điều kiện đổi trả'),
        bullets: [
          t('Trong vòng 7 ngày kể từ khi đơn hàng được giao thành công.'),
          t('Sản phẩm còn nguyên tem mác, chưa qua sử dụng và còn đầy đủ phụ kiện.'),
          t('Sản phẩm lỗi do nhà sản xuất hoặc giao sai mẫu, sai size.'),
        ],
      },
      {
        heading: t('Cách gửi yêu cầu'),
        bullets: [
          t('Liên hệ hotline 1900 6868 hoặc đến cửa hàng, cung cấp mã đơn hàng và lý do đổi trả.'),
          t('Nhân viên xác nhận điều kiện và hướng dẫn cách gửi trả hàng.'),
          t('Sau khi cửa hàng nhận và kiểm tra hàng, đơn được ghi nhận "Đã hoàn trả" và bạn được hoàn tiền.'),
          t('Với đơn COD: hãy lưu tài khoản ngân hàng nhận tiền trong chi tiết đơn hàng để được hoàn nhanh hơn.'),
        ],
        links: [{ to: '/account/orders', label: t('Đơn hàng của tôi') }],
      },
      {
        heading: t('Hoàn tiền'),
        bullets: [
          t('Đơn thanh toán qua VNPay: hoàn về đúng phương thức bạn đã thanh toán.'),
          t('Đơn COD: hoàn bằng chuyển khoản vào tài khoản ngân hàng bạn cung cấp.'),
        ],
        paragraphs: [t('Thời gian xử lý phụ thuộc vào ngân hàng và cổng thanh toán, thường từ 3 đến 7 ngày làm việc.')],
      },
      {
        heading: t('Bảo hành'),
        paragraphs: [
          t('Sản phẩm được bảo hành theo chính sách của nhà sản xuất. Vui lòng giữ lại mã đơn hàng để được hỗ trợ nhanh nhất qua hotline 1900 6868.'),
        ],
      },
    ],
  },
  vouchers: {
    title: t('Hướng dẫn săn mã giảm giá'),
    intro: t('Cách nhận và sử dụng mã giảm giá của Delta Sport để mua sắm tiết kiệm hơn.'),
    sections: [
      {
        heading: t('Nhận mã ở đâu'),
        bullets: [
          t('Banner khuyến mãi trên trang chủ.'),
          t('Thông báo khuyến mãi trong chuông thông báo của tài khoản.'),
          t('Chương trình ưu đãi từ cửa hàng theo từng đợt.'),
        ],
        links: [{ to: '/register', label: t('Đăng ký tài khoản nhận ưu đãi') }],
      },
      {
        heading: t('Cách dùng'),
        bullets: [
          t('Thêm sản phẩm vào giỏ hàng và tiến hành thanh toán.'),
          t('Ở bước thanh toán, mở mục mã giảm giá và chọn hoặc nhập mã.'),
          t('Hệ thống tự tính số tiền được giảm nếu đơn hàng đủ điều kiện.'),
        ],
      },
      {
        heading: t('Lưu ý'),
        bullets: [
          t('Mỗi mã có thời hạn, giá trị đơn tối thiểu và số lượt dùng riêng.'),
          t('Mỗi đơn hàng áp dụng một mã giảm giá.'),
          t('Đơn hủy sẽ được hoàn lại lượt dùng mã.'),
        ],
      },
    ],
  },
  payment: {
    title: t('Phương thức thanh toán & VNPay'),
    intro: t('Delta Sport hỗ trợ thanh toán linh hoạt và an toàn.'),
    sections: [
      {
        heading: t('Thanh toán khi nhận hàng'),
        paragraphs: [t('Bạn kiểm tra hàng và thanh toán tiền mặt cho nhân viên giao hàng khi nhận.')],
      },
      {
        heading: t('Thanh toán online qua VNPay'),
        bullets: [
          t('Chuyển khoản bằng mã QR VNPay hoặc ứng dụng ngân hàng.'),
          t('Thẻ ATM nội địa và thẻ tín dụng/ghi nợ quốc tế.'),
          t('Bạn được chuyển sang trang VNPay để nhập thông tin; Delta Sport không lưu số thẻ hay mã xác thực (OTP).'),
        ],
      },
      {
        heading: t('Thanh toán không thành công'),
        paragraphs: [
          t('Nếu thanh toán lỗi hoặc bạn thoát giữa chừng, đơn hàng vẫn được giữ và bạn có thể bấm "Tiếp tục thanh toán" trong Đơn hàng của tôi. Đơn chưa thanh toán sẽ tự hủy sau 24 giờ.'),
        ],
        links: [{ to: '/account/orders', label: t('Đơn hàng của tôi') }],
      },
      {
        heading: t('Hoàn tiền'),
        paragraphs: [
          t('Đơn đã thanh toán qua VNPay bị hủy hoặc hoàn trả sẽ được hoàn lại theo đúng phương thức thanh toán ban đầu. Xem thêm tại chính sách đổi trả.'),
        ],
        links: [{ to: '/policy/returns', label: t('Chính sách đổi trả & bảo hành') }],
      },
    ],
  },
};
