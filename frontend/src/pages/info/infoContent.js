/**
 * Nội dung các trang thông tin ở chân trang (footer). Mỗi trang gồm tiêu đề, mô tả ngắn và các mục.
 * Một mục có thể có: paragraphs (đoạn văn), bullets (gạch đầu dòng), links ({ to, label }).
 */
export const INFO_PAGES = {
  about: {
    title: 'Giới thiệu thương hiệu',
    intro:
      'Delta Sport là hệ sinh thái trang thiết bị, phụ kiện và trang phục thể thao chính hãng, dành riêng cho người chơi thể thao nghiêm túc.',
    sections: [
      {
        heading: 'Chúng tôi là ai',
        paragraphs: [
          'Delta Sport ra đời với mục tiêu giúp người chơi tiếp cận sản phẩm thể thao chính hãng với giá minh bạch và dịch vụ hậu mãi rõ ràng. Từ cầu lông, bóng đá, tennis đến chạy bộ và tập luyện thể lực, mỗi sản phẩm đều được chọn lọc từ các thương hiệu uy tín.',
        ],
      },
      {
        heading: 'Cam kết của Delta Sport',
        bullets: [
          '100% sản phẩm chính hãng, phát hiện hàng giả được hoàn tiền theo chính sách của cửa hàng.',
          'Giao hàng toàn quốc, cho phép đồng kiểm tra hàng khi nhận.',
          'Đổi trả trong 7 ngày kể từ khi nhận hàng đối với sản phẩm đủ điều kiện.',
          'Hỗ trợ khách hàng qua hotline 1900 6868.',
        ],
      },
      {
        heading: 'Danh mục sản phẩm',
        paragraphs: ['Giày, quần áo, vợt, bóng, phụ kiện và dụng cụ tập luyện cho nhiều môn thể thao.'],
        links: [{ to: '/products', label: 'Khám phá sản phẩm' }],
      },
    ],
  },
  stores: {
    title: 'Hệ thống cửa hàng',
    intro: 'Bạn có thể đến trực tiếp cửa hàng để xem sản phẩm, thử size và nhận hỗ trợ từ nhân viên.',
    sections: [
      {
        heading: 'Cửa hàng chính',
        bullets: [
          'Địa chỉ: Số 12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP. Hồ Chí Minh.',
          'Hotline: 1900 6868.',
          'Giờ mở cửa: 8:00 – 21:30 mỗi ngày.',
        ],
      },
      {
        heading: 'Mua hàng online',
        paragraphs: [
          'Nếu chưa tiện đến cửa hàng, bạn có thể đặt hàng trực tuyến và nhận hàng tại nhà. Đơn hàng được giao qua các đơn vị vận chuyển đối tác (GHN, GHTK).',
        ],
        links: [{ to: '/products', label: 'Mua sắm ngay' }],
      },
    ],
  },
  careers: {
    title: 'Tuyển dụng',
    intro: 'Cùng Delta Sport xây dựng trải nghiệm mua sắm thể thao tốt nhất cho cộng đồng người chơi.',
    sections: [
      {
        heading: 'Vì sao chọn Delta Sport',
        bullets: [
          'Môi trường trẻ, năng động, khuyến khích sáng kiến.',
          'Chế độ đãi ngộ minh bạch, ưu đãi mua sắm cho nhân viên.',
          'Cơ hội học hỏi và phát triển cùng đội ngũ.',
        ],
      },
      {
        heading: 'Vị trí thường tuyển',
        bullets: ['Nhân viên bán hàng và tư vấn sản phẩm', 'Nhân viên kho và đóng gói', 'Chăm sóc khách hàng', 'Marketing và nội dung'],
      },
      {
        heading: 'Ứng tuyển',
        paragraphs: [
          'Hiện chưa có tin tuyển dụng cụ thể. Bạn có thể gửi hồ sơ (CV) kèm vị trí mong muốn đến hotline 1900 6868 hoặc đến trực tiếp cửa hàng chính để được tiếp nhận.',
        ],
      },
    ],
  },
  privacy: {
    title: 'Chính sách bảo mật',
    intro: 'Delta Sport tôn trọng và bảo vệ thông tin cá nhân của khách hàng.',
    sections: [
      {
        heading: 'Thông tin chúng tôi thu thập',
        bullets: [
          'Thông tin tài khoản: họ tên, email, số điện thoại.',
          'Thông tin giao hàng: địa chỉ nhận hàng.',
          'Thông tin đơn hàng và lịch sử mua sắm.',
        ],
      },
      {
        heading: 'Mục đích sử dụng',
        bullets: [
          'Xử lý đơn hàng, giao hàng và chăm sóc sau bán.',
          'Gửi thông báo về đơn hàng, khuyến mãi (bạn có thể tắt nhận khuyến mãi).',
          'Cải thiện chất lượng dịch vụ và phòng chống gian lận.',
        ],
      },
      {
        heading: 'Thanh toán',
        paragraphs: [
          'Delta Sport không lưu số thẻ, mật khẩu hay mã xác thực (OTP) của ngân hàng. Việc nhập thông tin thanh toán được thực hiện trực tiếp trên cổng VNPay.',
        ],
      },
      {
        heading: 'Chia sẻ thông tin',
        paragraphs: [
          'Thông tin chỉ được chia sẻ với đơn vị vận chuyển và cổng thanh toán ở mức cần thiết để hoàn tất đơn hàng, hoặc khi có yêu cầu của cơ quan có thẩm quyền.',
        ],
      },
      {
        heading: 'Quyền của bạn',
        paragraphs: ['Bạn có thể xem và cập nhật thông tin, đổi mật khẩu, quản lý thiết bị đăng nhập trong mục Tài khoản.'],
        links: [{ to: '/account/profile', label: 'Đến trang tài khoản' }],
      },
    ],
  },
  returns: {
    title: 'Chính sách đổi trả & bảo hành',
    intro: 'Đổi trả nhanh chóng, minh bạch trong 7 ngày kể từ khi bạn nhận hàng.',
    sections: [
      {
        heading: 'Điều kiện đổi trả',
        bullets: [
          'Trong vòng 7 ngày kể từ khi đơn hàng được giao thành công.',
          'Sản phẩm còn nguyên tem mác, chưa qua sử dụng và còn đầy đủ phụ kiện.',
          'Sản phẩm lỗi do nhà sản xuất hoặc giao sai mẫu, sai size.',
        ],
      },
      {
        heading: 'Cách gửi yêu cầu',
        bullets: [
          'Liên hệ hotline 1900 6868 hoặc đến cửa hàng, cung cấp mã đơn hàng và lý do đổi trả.',
          'Nhân viên xác nhận điều kiện và hướng dẫn cách gửi trả hàng.',
          'Sau khi cửa hàng nhận và kiểm tra hàng, đơn được ghi nhận "Đã hoàn trả" và bạn được hoàn tiền.',
          'Với đơn COD: hãy lưu tài khoản ngân hàng nhận tiền trong chi tiết đơn hàng để được hoàn nhanh hơn.',
        ],
        links: [{ to: '/account/orders', label: 'Đơn hàng của tôi' }],
      },
      {
        heading: 'Hoàn tiền',
        bullets: [
          'Đơn thanh toán qua VNPay: hoàn về đúng phương thức bạn đã thanh toán.',
          'Đơn COD: hoàn bằng chuyển khoản vào tài khoản ngân hàng bạn cung cấp.',
        ],
        paragraphs: ['Thời gian xử lý phụ thuộc vào ngân hàng và cổng thanh toán, thường từ 3 đến 7 ngày làm việc.'],
      },
      {
        heading: 'Bảo hành',
        paragraphs: [
          'Sản phẩm được bảo hành theo chính sách của nhà sản xuất. Vui lòng giữ lại mã đơn hàng để được hỗ trợ nhanh nhất qua hotline 1900 6868.',
        ],
      },
    ],
  },
  vouchers: {
    title: 'Hướng dẫn săn mã giảm giá',
    intro: 'Cách nhận và sử dụng mã giảm giá của Delta Sport để mua sắm tiết kiệm hơn.',
    sections: [
      {
        heading: 'Nhận mã ở đâu',
        bullets: [
          'Banner khuyến mãi trên trang chủ.',
          'Thông báo khuyến mãi trong chuông thông báo của tài khoản.',
          'Chương trình ưu đãi từ cửa hàng theo từng đợt.',
        ],
        links: [{ to: '/register', label: 'Đăng ký tài khoản nhận ưu đãi' }],
      },
      {
        heading: 'Cách dùng',
        bullets: [
          'Thêm sản phẩm vào giỏ hàng và tiến hành thanh toán.',
          'Ở bước thanh toán, mở mục mã giảm giá và chọn hoặc nhập mã.',
          'Hệ thống tự tính số tiền được giảm nếu đơn hàng đủ điều kiện.',
        ],
      },
      {
        heading: 'Lưu ý',
        bullets: [
          'Mỗi mã có thời hạn, giá trị đơn tối thiểu và số lượt dùng riêng.',
          'Mỗi đơn hàng áp dụng một mã giảm giá.',
          'Đơn hủy sẽ được hoàn lại lượt dùng mã.',
        ],
      },
    ],
  },
  payment: {
    title: 'Phương thức thanh toán & VNPay',
    intro: 'Delta Sport hỗ trợ thanh toán linh hoạt và an toàn.',
    sections: [
      {
        heading: 'Thanh toán khi nhận hàng',
        paragraphs: ['Bạn kiểm tra hàng và thanh toán tiền mặt cho nhân viên giao hàng khi nhận.'],
      },
      {
        heading: 'Thanh toán online qua VNPay',
        bullets: [
          'Chuyển khoản bằng mã QR VNPay hoặc ứng dụng ngân hàng.',
          'Thẻ ATM nội địa và thẻ tín dụng/ghi nợ quốc tế.',
          'Bạn được chuyển sang trang VNPay để nhập thông tin; Delta Sport không lưu số thẻ hay mã xác thực (OTP).',
        ],
      },
      {
        heading: 'Thanh toán không thành công',
        paragraphs: [
          'Nếu thanh toán lỗi hoặc bạn thoát giữa chừng, đơn hàng vẫn được giữ và bạn có thể bấm "Tiếp tục thanh toán" trong Đơn hàng của tôi. Đơn chưa thanh toán sẽ tự hủy sau 24 giờ.',
        ],
        links: [{ to: '/account/orders', label: 'Đơn hàng của tôi' }],
      },
      {
        heading: 'Hoàn tiền',
        paragraphs: [
          'Đơn đã thanh toán qua VNPay bị hủy hoặc hoàn trả sẽ được hoàn lại theo đúng phương thức thanh toán ban đầu. Xem thêm tại chính sách đổi trả.',
        ],
        links: [{ to: '/policy/returns', label: 'Chính sách đổi trả & bảo hành' }],
      },
    ],
  },
};
