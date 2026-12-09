import 'v7_models.dart';

/// Deterministic synthetic fixtures for TripMate V7 Local Prototype.
/// Uses exclusively bundled licensed local assets in app/assets/.
class V7Fixtures {
  static const String imgBay = 'assets/coastal/bay.webp';
  static const String imgChinatown = 'assets/coastal/chinatown.webp';
  static const String imgFood = 'assets/coastal/food.webp';
  static const String imgEvening = 'assets/coastal/gallery-evening.webp';
  static const String imgGallery = 'assets/coastal/gallery.webp';
  static const String imgGardens = 'assets/coastal/gardens.webp';
  static const String imgGrove = 'assets/coastal/grove.webp';
  static const String imgKampong = 'assets/coastal/kampong.webp';
  static const String imgSonTra = 'assets/v71/son-tra.webp';
  static const String imgHoiAn = 'assets/v71/hoi-an.webp';
  static const String imgHoiAnEvening = 'assets/v71/hoi-an-evening.webp';
  static const String imgDaLat = 'assets/v71/da-lat.webp';
  static const String imgHaLong = 'assets/v71/ha-long.webp';
  static const String imgSingapore = 'assets/trips/singapore-cover.jpg';

  static List<V7User> users() => const [
        V7User(
          id: 'u_phuc',
          handle: 'phuc',
          displayName: 'Phúc Nguyễn',
          bio: 'Lên kế hoạch hành trình chậm, nhiếp ảnh đường phố và ẩm thực địa phương.',
          location: 'TP. Hồ Chí Minh, Việt Nam',
          avatarAsset: '',
          followersCount: 1240,
          followingCount: 186,
          tripsCount: 14,
          website: 'tripmate.local/@phuc',
        ),
        V7User(
          id: 'u_minhduc',
          handle: 'minhduc',
          displayName: 'Minh Đức',
          bio: 'Cộng tác viên lịch trình miền Trung & cung đường ven biển.',
          location: 'Đà Nẵng, Việt Nam',
          avatarAsset: '',
          followersCount: 842,
          followingCount: 210,
          tripsCount: 9,
        ),
        V7User(
          id: 'u_thuha',
          handle: 'thu.ha',
          displayName: 'Thu Hà',
          bio: 'Tác giả cẩm nang Đà Lạt & Hội An. Chia sẻ kinh nghiệm tự túc rõ ràng.',
          location: 'Đà Lạt, Lâm Đồng',
          avatarAsset: '',
          followersCount: 2410,
          followingCount: 316,
          tripsCount: 24,
        ),
        V7User(
          id: 'u_lananh',
          handle: 'lananh',
          displayName: 'Lan Anh',
          bio: 'Yêu cà phê sáng, kiến trúc cổ và các chuyến đi cuối tuần.',
          location: 'Hà Nội, Việt Nam',
          avatarAsset: '',
          followersCount: 518,
          followingCount: 145,
          tripsCount: 7,
        ),
        V7User(
          id: 'u_quanghuy',
          handle: 'quanghuy',
          displayName: 'Quang Huy',
          bio: 'Tài khoản riêng tư — chỉ chia sẻ nhật ký chuyến đi với bạn bè được duyệt.',
          location: 'Huế, Việt Nam',
          avatarAsset: '',
          isPrivate: true,
          followersCount: 94,
          followingCount: 62,
          tripsCount: 5,
        ),
        V7User(
          id: 'u_mod',
          handle: 'mod_tripmate',
          displayName: 'Điều phối cộng đồng',
          bio: 'Tài khoản kiểm duyệt nội dung, khiếu nại và hiệu chỉnh dữ liệu địa điểm.',
          location: 'TripMate Operations',
          avatarAsset: '',
          isModerator: true,
          followersCount: 310,
          followingCount: 12,
          tripsCount: 2,
        ),
      ];

  static List<V7Place> places() => const [
        V7Place(
          id: 'pl_hoian',
          name: 'Phố cổ Hội An',
          region: 'Quảng Nam',
          country: 'Việt Nam',
          category: 'Văn hoá',
          summary:
              'Di sản văn hoá thế giới với kiến trúc nhà cổ, phố đèn lồng ven sông Hoài và ẩm thực miền Trung đặc sắc.',
          coverAsset: imgHoiAn,
          galleryAssets: [imgHoiAn, imgHoiAnEvening],
          bestSeason: 'Tháng 2 – 5',
          visitDuration: '1 – 2 ngày',
          priceHint: '120.000đ vé tham quan phố cổ',
          suitableFor: 'Gia đình, nhóm bạn, cặp đôi',
          tags: ['Di sản', 'Văn hoá', 'Ẩm thực', 'Chụp ảnh'],
          lat: 15.8801,
          lng: 108.3380,
        ),
        V7Place(
          id: 'pl_danang',
          name: 'Bán đảo Sơn Trà & Đà Nẵng',
          region: 'Đà Nẵng',
          country: 'Việt Nam',
          category: 'Biển & nghỉ dưỡng',
          summary:
              'Cung đường ven biển tuyệt đẹp nối trung tâm Đà Nẵng, bãi biển Mỹ Khê và bán đảo Sơn Trà xanh mát.',
          coverAsset: imgSonTra,
          galleryAssets: [imgSonTra],
          bestSeason: 'Tháng 3 – 8',
          visitDuration: '4 – 6 giờ',
          priceHint: 'Miễn phí vào bán đảo',
          suitableFor: 'Nhóm bạn, gia đình',
          tags: ['Biển', 'Thiên nhiên', 'Cảnh đẹp'],
          lat: 16.1066,
          lng: 108.2624,
        ),
        V7Place(
          id: 'pl_dalat',
          name: 'Hồ Xuân Hương',
          region: 'Lâm Đồng',
          country: 'Việt Nam',
          category: 'Thiên nhiên',
          summary:
              'Hồ hình lưỡi liềm ở trung tâm Đà Lạt, gần Quảng trường Lâm Viên và Vườn hoa thành phố.',
          coverAsset: imgDaLat,
          galleryAssets: [imgDaLat],
          bestSeason: 'Tháng 11 – 3',
          visitDuration: 'Dạo hồ theo thời gian của bạn',
          priceHint: 'Chi phí dịch vụ tuỳ điểm dừng',
          suitableFor: 'Cặp đôi, đi một mình, nhóm bạn',
          tags: ['Hồ', 'Đi bộ', 'Trung tâm'],
          lat: 11.9450803,
          lng: 108.4487222,
        ),
        V7Place(
          id: 'pl_halong',
          name: 'Vịnh Hạ Long',
          region: 'Quảng Ninh',
          country: 'Việt Nam',
          category: 'Thiên nhiên',
          summary:
              'Hàng nghìn đảo đá vôi giữa làn nước xanh ngọc, lý tưởng cho hành trình du thuyền trong ngày hoặc qua đêm.',
          coverAsset: imgHaLong,
          galleryAssets: [imgHaLong],
          bestSeason: 'Tháng 10 – 4',
          visitDuration: '1 – 2 ngày',
          priceHint: 'Từ 650.000đ tour vịnh trong ngày',
          suitableFor: 'Gia đình, nhóm bạn',
          tags: ['Di sản', 'Du thuyền', 'Cảnh quan'],
          lat: 20.9101,
          lng: 107.1839,
        ),
        V7Place(
          id: 'pl_marinabay',
          name: 'Marina Bay & Gardens by the Bay',
          region: 'Singapore',
          country: 'Singapore',
          category: 'Đô thị & Kiến trúc',
          summary:
              'Khu vịnh hiện đại kết hợp không gian xanh biểu tượng, bảo tàng nghệ thuật và đường đi bộ ven sông.',
          coverAsset: imgSingapore,
          galleryAssets: [imgSingapore, imgGardens, imgEvening, imgGallery],
          bestSeason: 'Quanh năm',
          visitDuration: 'Nửa ngày – 1 ngày',
          priceHint: 'Miễn phí khu ngoài trời; vé nhà kính ~600.000đ',
          suitableFor: 'Gia đình, đi lần đầu',
          tags: ['Kiến trúc', 'Đô thị', 'Chụp ảnh'],
          lat: 1.2834,
          lng: 103.8607,
        ),
        V7Place(
          id: 'pl_sapa',
          name: 'Sapa & Bản Cát Cát',
          region: 'Lào Cai',
          country: 'Việt Nam',
          category: 'Trekking',
          summary:
              'Ruộng bậc thang, mây núi Hoàng Liên Sơn và văn hoá bản địa miền núi phía Bắc.',
          coverAsset: '',
          galleryAssets: [],
          isMissingMedia: true,
          bestSeason: 'Tháng 9 – 11',
          visitDuration: '3 ngày 2 đêm',
          priceHint: '150.000đ vé bản',
          suitableFor: 'Nhóm bạn, yêu thiên nhiên',
          tags: ['Trekking', 'Ruộng bậc thang', 'Văn hoá'],
          lat: 22.3364,
          lng: 103.8438,
        ),
        V7Place(
          id: 'pl_tokyo',
          name: 'Tokyo — Asakusa & Shibuya',
          region: 'Kanto',
          country: 'Nhật Bản',
          category: 'Cảnh quan',
          summary:
              'Sự giao thoa tinh tế giữa đền cổ truyền thống, khu phố ẩm thực và nhịp sống đô thị hiện đại.',
          coverAsset: '',
          galleryAssets: [],
          isMissingMedia: true,
          bestSeason: 'Tháng 3 – 4, 10 – 11',
          visitDuration: '4 – 5 ngày',
          priceHint: 'Miễn phí tham quan phố & đền',
          suitableFor: 'Đi tự túc, gia đình',
          tags: ['Cảnh quan', 'Ẩm thực', 'Thành phố'],
          lat: 35.7148,
          lng: 139.7967,
        ),
        V7Place(
          id: 'pl_santorini',
          name: 'Santorini — Oia',
          region: 'Cyclades',
          country: 'Hy Lạp',
          category: 'Nghỉ dưỡng',
          summary:
              'Ngôi làng tường trắng mái vòm xanh trên vách đá nhìn ra biển Aegean, nổi tiếng vào lúc hoàng hôn.',
          coverAsset: '',
          galleryAssets: [],
          isMissingMedia: true,
          bestSeason: 'Tháng 5 – 9',
          visitDuration: '2 – 3 ngày',
          priceHint: 'Miễn phí dạo phố Oia',
          suitableFor: 'Cặp đôi, nghỉ dưỡng',
          tags: ['Nghỉ dưỡng', 'Hoàng hôn', 'Biển đảo'],
          lat: 36.4618,
          lng: 25.3753,
        ),
        V7Place(
          id: 'pl_missing',
          name: 'Điểm dừng chân Đèo Hải Vân (Đang cập nhật ảnh)',
          region: 'Thừa Thiên Huế – Đà Nẵng',
          country: 'Việt Nam',
          category: 'Cảnh quan',
          summary:
              'Fixture kiểm thử trạng thái thiếu ảnh (missing media fallback) để xác minh giao diện không bị vỡ khi ảnh chưa sẵn sàng.',
          coverAsset: '',
          galleryAssets: [],
          bestSeason: 'Tháng 4 – 8',
          visitDuration: '1 – 2 giờ',
          priceHint: 'Miễn phí',
          suitableFor: 'Đi xe máy, ô tô',
          tags: ['Đèo', 'Kiểm thử'],
          lat: 16.1883,
          lng: 108.1306,
          isMissingMedia: true,
        ),
        V7Place(
          id: 'pl_caudat',
          name: 'Đồi chè Cầu Đất',
          region: 'Lâm Đồng',
          country: 'Việt Nam',
          category: 'Thiên nhiên',
          summary: 'Vùng trồng chè ở phía đông Đà Lạt, có đồi chè và nhà máy chè cũ.',
          coverAsset: '',
          galleryAssets: [],
          isMissingMedia: true,
          bestSeason: 'Kiểm tra thời tiết trước chuyến đi',
          visitDuration: '1 – 2 giờ',
          priceHint: 'Xác nhận giá tại điểm đến',
          suitableFor: 'Người thích cảnh quan thiên nhiên',
          tags: ['Đồi chè', 'Săn mây', 'Cảnh quan'],
          lat: 11.877753,
          lng: 108.560337,
        ),
      ];

  static List<V7Review> reviews() => const [
        V7Review(
          id: 'rev_1',
          placeId: 'pl_hoian',
          authorId: 'u_thuha',
          rating: 5,
          body:
              'Nên đi từ 16:30 để chụp ánh nắng chiều trên tường vàng, sau đó ở lại ngắm đèn lồng lên sáng rất yên bình.',
          createdAtLabel: '2 ngày trước',
          photoAssets: [imgHoiAn, imgHoiAnEvening],
        ),
        V7Review(
          id: 'rev_2',
          placeId: 'pl_hoian',
          authorId: 'u_minhduc',
          rating: 5,
          body:
              'Cao lầu và bánh mì phố cổ rất đáng thử. Buổi sáng sớm cực kỳ vắng khách, đi bộ rất thích.',
          createdAtLabel: '5 ngày trước',
          photoAssets: [],
        ),
        V7Review(
          id: 'rev_3',
          placeId: 'pl_danang',
          authorId: 'u_lananh',
          rating: 5,
          body:
              'Đường lên Sơn Trà thoáng và nhiều điểm dừng ngắm vịnh đẹp. Nhớ kiểm tra phanh xe nếu đi xe máy.',
          createdAtLabel: '1 tuần trước',
        ),
        V7Review(
          id: 'rev_4',
          placeId: 'pl_dalat',
          authorId: 'u_phuc',
          rating: 4,
          body:
              'Sáng sớm ở đồi chè Cầu Đất sương dày và mát lạnh, nên mang áo khoác nhẹ và đi trước 6h.',
          createdAtLabel: '3 ngày trước',
        ),
        V7Review(
          id: 'rev_5',
          placeId: 'pl_marinabay',
          authorId: 'u_thuha',
          rating: 5,
          body:
              'Khu đi bộ ven vịnh rất sạch và dễ di chuyển bằng tàu điện. Buổi tối có nhạc nước miễn phí.',
          createdAtLabel: '1 tuần trước',
        ),
      ];

  static List<V7Trip> trips() {
    // Build a dense 14-day / 42-activity stress-test trip
    final denseDays = List<V7TripDay>.generate(14, (i) {
      final dayNum = i + 1;
      return V7TripDay(
        dayNumber: dayNum,
        dateLabel: '${10 + i} Thg 01, 2027',
        title: 'Chặng $dayNum — Hành trình Xuyên Việt',
        privateDayNote: 'Ghi chú riêng tư ngày $dayNum (chỉ thành viên thấy)',
        activities: [
          V7TripActivity(
            id: 'xv_${dayNum}_1',
            timeRange: '07:30 – 09:00',
            title: 'Cà phê sáng & ăn sáng địa phương (Ngày $dayNum)',
            subtitle: 'Quán địa phương gần trung tâm',
            category: 'Ẩm thực',
            thumbnailAsset: '',
            estimatedCostVnd: 120000,
            privateNote: 'Mã đặt bàn riêng #XV$dayNum',
          ),
          V7TripActivity(
            id: 'xv_${dayNum}_2',
            timeRange: '09:30 – 12:00',
            title: 'Khám phá điểm di sản & chụp ảnh chặng $dayNum',
            subtitle: 'Di chuyển ~15 phút',
            category: 'Tham quan',
            placeId: dayNum.isEven ? 'pl_hoian' : 'pl_dalat',
            thumbnailAsset: dayNum.isEven ? imgHoiAn : imgDaLat,
            estimatedCostVnd: 200000,
          ),
          V7TripActivity(
            id: 'xv_${dayNum}_3',
            timeRange: '15:30 – 18:00',
            title: 'Dạo bộ hoàng hôn & tổng kết ngày $dayNum',
            subtitle: 'Khu ven biển / quảng trường',
            category: 'Trải nghiệm',
            thumbnailAsset: '',
            estimatedCostVnd: 180000,
          ),
        ],
      );
    });

    return [
      V7Trip(
        id: 'trip_danang',
        ownerId: 'u_phuc',
        title: 'Đà Nẵng – Hội An',
        destination: 'Đà Nẵng & Quảng Nam',
        dateRangeLabel: '12 – 14 Thg 12, 2026',
        startDate: DateTime(2026, 12, 12),
        coverAsset: imgHoiAn,
        lifecycle: V7TripLifecycle.upcoming,
        privateBudgetNote: 'Ngân sách nội bộ nhóm: tối đa 9.000.000đ/người (không xuất bản công khai).',
        privateDocuments: const [
          'Vé máy bay SGN–DAD (mã đặt chỗ riêng tư)',
          'Xác nhận phòng Minh Boutique Hotel',
        ],
        checklist: const [
          V7ChecklistItem(id: 'ck_1', label: 'Lên lịch trình chi tiết', done: true),
          V7ChecklistItem(id: 'ck_2', label: 'Đặt vé di chuyển', done: true),
          V7ChecklistItem(id: 'ck_3', label: 'Đặt nơi lưu trú tại Hội An', done: false),
          V7ChecklistItem(id: 'ck_4', label: 'Chuẩn bị hành lý & máy ảnh', done: false),
          V7ChecklistItem(id: 'ck_5', label: 'Kiểm tra giấy tờ tuỳ thân', done: false),
        ],
        members: const [
          V7TripMember(userId: 'u_phuc', role: V7MemberRole.owner),
          V7TripMember(userId: 'u_minhduc', role: V7MemberRole.editor),
          V7TripMember(userId: 'u_thuha', role: V7MemberRole.viewer),
        ],
        days: const [
          V7TripDay(
            dayNumber: 1,
            dateLabel: 'Thứ 7, 12/12',
            title: 'Khám phá Đà Nẵng & Bán đảo Sơn Trà',
            privateDayNote: 'Gọi tài xế đón lúc 07:15 (SĐT lưu trong ghi chú riêng).',
            activities: [
              V7TripActivity(
                id: 'dn_1_1',
                timeRange: '07:30 – 08:30',
                title: 'Đến sân bay Đà Nẵng & ăn sáng Mì Quảng',
                subtitle: 'Sân bay DAD · ~15 phút di chuyển',
                category: 'Di chuyển',
                thumbnailAsset: '',
                estimatedCostVnd: 150000,
                privateNote: 'Chuyến bay VN112 — chỉ nhóm thấy',
              ),
              V7TripActivity(
                id: 'dn_1_2',
                timeRange: '10:30 – 12:30',
                title: 'Bán đảo Sơn Trà',
                subtitle: 'Ngắm cảnh, chùa Linh Ứng · 2 giờ',
                category: 'Tham quan',
                placeId: 'pl_danang',
                thumbnailAsset: imgSonTra,
                estimatedCostVnd: 100000,
              ),
              V7TripActivity(
                id: 'dn_1_3',
                timeRange: '15:30 – 17:30',
                title: 'Bãi biển Mỹ Khê',
                subtitle: 'Tắm biển, dạo cát và ngắm hoàng hôn',
                category: 'Nghỉ dưỡng',
                thumbnailAsset: '',
                estimatedCostVnd: 80000,
              ),
            ],
          ),
          V7TripDay(
            dayNumber: 2,
            dateLabel: 'CN, 13/12',
            title: 'Hội An cổ kính & trải nghiệm thủ công',
            privateDayNote: 'Đã cọc 500k cho workshop đèn lồng.',
            activities: [
              V7TripActivity(
                id: 'dn_2_1',
                timeRange: '08:00 – 09:00',
                title: 'Di chuyển đến Hội An',
                subtitle: 'Đà Nẵng → Hội An · ~45 phút',
                category: 'Di chuyển',
                thumbnailAsset: '',
                estimatedCostVnd: 120000,
              ),
              V7TripActivity(
                id: 'dn_2_2',
                timeRange: '09:30 – 11:30',
                title: 'Phố cổ Hội An',
                subtitle: 'Tham quan nhà cổ, chụp ảnh, dạo phố',
                category: 'Tham quan',
                placeId: 'pl_hoian',
                thumbnailAsset: imgHoiAn,
                estimatedCostVnd: 120000,
              ),
              V7TripActivity(
                id: 'dn_2_3',
                timeRange: '12:00 – 13:30',
                title: 'Ăn trưa đặc sản Hội An',
                subtitle: 'Cao lầu, cơm gà phố cổ',
                category: 'Ẩm thực',
                thumbnailAsset: '',
                estimatedCostVnd: 200000,
              ),
              V7TripActivity(
                id: 'dn_2_4',
                timeRange: '17:30 – 19:30',
                title: 'Ngắm đèn lồng bên sông Hoài',
                subtitle: 'Đi bộ dọc Bạch Đằng & thưởng thức ẩm thực đêm',
                category: 'Trải nghiệm',
                thumbnailAsset: '',
                estimatedCostVnd: 250000,
              ),
            ],
          ),
          V7TripDay(
            dayNumber: 3,
            dateLabel: 'Thứ 2, 14/12',
            title: 'Cà phê sáng & quay về',
            activities: [
              V7TripActivity(
                id: 'dn_3_1',
                timeRange: '08:00 – 10:00',
                title: 'Cà phê sân thượng ngắm mái ngói cổ',
                subtitle: 'Trung tâm phố cổ Hội An',
                category: 'Ẩm thực',
                thumbnailAsset: '',
                estimatedCostVnd: 95000,
              ),
            ],
          ),
        ],
      ),
      V7Trip(
        id: 'trip_singapore',
        ownerId: 'u_phuc',
        title: 'Singapore City Trip',
        destination: 'Singapore',
        dateRangeLabel: '07 – 09 Thg 12, 2026',
        startDate: DateTime(2026, 12, 7),
        coverAsset: imgSingapore,
        lifecycle: V7TripLifecycle.ongoing,
        checklist: const [
          V7ChecklistItem(id: 'sg_1', label: 'Khai báo SG Arrival Card', done: true),
          V7ChecklistItem(id: 'sg_2', label: 'Thẻ thanh toán MRT', done: true),
          V7ChecklistItem(id: 'sg_3', label: 'Lưu vé Gardens by the Bay', done: true),
        ],
        members: const [
          V7TripMember(userId: 'u_phuc', role: V7MemberRole.owner),
          V7TripMember(userId: 'u_lananh', role: V7MemberRole.editor),
        ],
        days: const [
          V7TripDay(dayNumber: 1, dateLabel: '07/12/2026', title: 'Đến Singapore', activities: []),
          V7TripDay(
            dayNumber: 2,
            dateLabel: '08/12/2026',
            title: 'Vịnh Marina & Khu vườn xanh',
            activities: [
              V7TripActivity(
                id: 'sg_1_1',
                timeRange: '09:30 – 12:00',
                title: 'Gardens by the Bay — Cloud Forest',
                subtitle: '18 Marina Gardens Dr · Ga Bayfront MRT',
                category: 'Tham quan',
                placeId: 'pl_marinabay',
                thumbnailAsset: imgGardens,
                estimatedCostVnd: 620000,
              ),
              V7TripActivity(
                id: 'sg_1_2',
                timeRange: '14:00 – 16:30',
                title: 'National Gallery & đi bộ ven sông',
                subtitle: '1 St Andrew’s Rd · ~15 phút từ Marina Bay',
                category: 'Văn hoá',
                thumbnailAsset: imgGallery,
                estimatedCostVnd: 350000,
              ),
              V7TripActivity(
                id: 'sg_1_3',
                timeRange: '19:30 – 21:00',
                title: 'Hoàng hôn & ánh đèn Marina Bay Sands',
                subtitle: 'Promenade ven vịnh',
                category: 'Trải nghiệm',
                placeId: 'pl_marinabay',
                thumbnailAsset: imgSingapore,
                estimatedCostVnd: 0,
              ),
            ],
          ),
          V7TripDay(dayNumber: 3, dateLabel: '09/12/2026', title: 'Rời Singapore', activities: []),
        ],
      ),
      V7Trip(
        id: 'trip_xuyenviet_14d',
        ownerId: 'u_phuc',
        title: 'Xuyên Việt 14 ngày (Kiểm thử lịch dày)',
        destination: 'Hà Nội → TP.HCM',
        dateRangeLabel: '10 – 23 Thg 01, 2027',
        coverAsset: '',
        lifecycle: V7TripLifecycle.draft,
        checklist: const [
          V7ChecklistItem(id: 'xv_ck1', label: 'Chốt tuyến tàu hoả Bắc – Nam', done: false),
          V7ChecklistItem(id: 'xv_ck2', label: 'Danh sách điểm dừng 14 ngày', done: true),
        ],
        members: const [
          V7TripMember(userId: 'u_phuc', role: V7MemberRole.owner),
          V7TripMember(userId: 'u_minhduc', role: V7MemberRole.editor),
        ],
        days: denseDays,
      ),
      const V7Trip(
        id: 'trip_halong_done',
        ownerId: 'u_phuc',
        title: 'Vịnh Hạ Long cuối tuần',
        destination: 'Quảng Ninh',
        dateRangeLabel: '20 – 22 Thg 11, 2026',
        coverAsset: imgHaLong,
        lifecycle: V7TripLifecycle.completed,
        checklist: [
          V7ChecklistItem(id: 'hl_1', label: 'Đặt du thuyền', done: true),
          V7ChecklistItem(id: 'hl_2', label: 'Lưu ảnh kỷ niệm', done: true),
        ],
        members: [
          V7TripMember(userId: 'u_phuc', role: V7MemberRole.owner),
        ],
        days: [
          V7TripDay(
            dayNumber: 1,
            dateLabel: '20 Thg 11',
            title: 'Lên tàu & ngắm vịnh',
            activities: [
              V7TripActivity(
                id: 'hl_a1',
                timeRange: '12:00 – 17:00',
                title: 'Du thuyền Vịnh Hạ Long',
                subtitle: 'Cảng Tuần Châu',
                category: 'Tham quan',
                placeId: 'pl_halong',
                thumbnailAsset: imgHaLong,
                estimatedCostVnd: 1500000,
              ),
            ],
          ),
        ],
      ),
    ];
  }

  static List<V7TripPublication> publications() => const [
        V7TripPublication(
          id: 'pub_hoian_3n2d',
          sourceTripId: 'trip_danang',
          authorId: 'u_thuha',
          title: 'Đà Nẵng – Hội An 3 ngày 2 đêm',
          destination: 'Đà Nẵng & Hội An',
          summary:
              'Bản snapshot công khai đã lọc toàn bộ ghi chú riêng tư, chi phí nội bộ và thông tin đặt chỗ cá nhân.',
          durationLabel: '3 ngày 2 đêm · 8 điểm dừng',
          coverAsset: imgHoiAn,
          audience: V7Audience.public,
          publishedAtLabel: 'Xuất bản 2 ngày trước',
          copiesCount: 48,
          sanitizedDays: [
            V7TripDay(
              dayNumber: 1,
              dateLabel: 'Ngày 1',
              title: 'Đà Nẵng & Bán đảo Sơn Trà',
              activities: [
                V7TripActivity(
                  id: 'p_1_1',
                  timeRange: '08:30 – 10:30',
                  title: 'Bán đảo Sơn Trà',
                  subtitle: 'Ngắm cảnh vịnh Đà Nẵng',
                  category: 'Tham quan',
                  placeId: 'pl_danang',
                  thumbnailAsset: imgSonTra,
                ),
                V7TripActivity(
                  id: 'p_1_2',
                  timeRange: '15:30 – 17:30',
                  title: 'Bãi biển Mỹ Khê',
                  subtitle: 'Tắm biển & ngắm hoàng hôn',
                  category: 'Nghỉ dưỡng',
                  thumbnailAsset: '',
                ),
              ],
            ),
            V7TripDay(
              dayNumber: 2,
              dateLabel: 'Ngày 2',
              title: 'Phố cổ Hội An',
              activities: [
                V7TripActivity(
                  id: 'p_2_1',
                  timeRange: '09:00 – 11:30',
                  title: 'Phố cổ Hội An',
                  subtitle: 'Dạo phố nhà cổ & chụp ảnh',
                  category: 'Văn hoá',
                  placeId: 'pl_hoian',
                  thumbnailAsset: imgHoiAn,
                ),
                V7TripActivity(
                  id: 'p_2_2',
                  timeRange: '17:30 – 19:30',
                  title: 'Đèn lồng sông Hoài',
                  subtitle: 'Ẩm thực đêm phố cổ',
                  category: 'Trải nghiệm',
                  thumbnailAsset: imgHoiAnEvening,
                ),
              ],
            ),
          ],
        ),
      ];

  static List<V7Post> posts() => const [
        V7Post(
          id: 'post_hoian',
          authorId: 'u_thuha',
          createdAtLabel: '3 giờ trước',
          caption:
              'Hội An lúc hoàng hôn thật sự rất bình yên. Ánh đèn lồng bắt đầu lên khoảng 17:30, gió mát dọc bờ sông Hoài và hàng quán không quá đông nếu đi vào ngày thường. Chạm vào thẻ địa điểm trên từng ảnh để xem chi tiết và thêm thẳng vào chuyến đi của bạn.',
          primaryPlaceId: 'pl_hoian',
          primaryPlaceName: 'Phố cổ Hội An, Quảng Nam',
          taggedUserHandles: ['minhduc', 'phuc'],
          attachedPublicationId: 'pub_hoian_3n2d',
          hashtags: ['#HoiAn', '#DuLichVietNam', '#HoangHon'],
          likedBy: {'u_phuc', 'u_minhduc', 'u_lananh'},
          sharesCount: 42,
          media: [
            V7PostMedia(
              assetPath: imgHoiAn,
              placeId: 'pl_hoian',
              placeName: 'Phố cổ Hội An',
              caption: 'Đèn lồng trên phố cổ Hội An',
            ),
            V7PostMedia(
              assetPath: imgHoiAnEvening,
              placeId: 'pl_hoian',
              placeName: 'Đèn lồng phố cổ Hội An',
              caption: 'Đèn lồng lên sáng khi trời vừa sẩm tối',
            ),
            V7PostMedia(
              assetPath: imgSonTra,
              placeId: 'pl_danang',
              placeName: 'Bán đảo Sơn Trà, Đà Nẵng',
              caption: 'Toàn cảnh Đà Nẵng và bán đảo Sơn Trà',
            ),
          ],
        ),
        V7Post(
          id: 'post_singapore',
          authorId: 'u_phuc',
          createdAtLabel: '1 ngày trước',
          caption:
              'Một ngày bên vịnh Singapore — thành phố hiện đại, sôi động nhưng vẫn giữ được rất nhiều không gian xanh và đường đi bộ dễ chịu cho người đi lần đầu. / One full day around Marina Bay: effortless MRT links, lush indoor gardens, and calm waterfront walks.',
          primaryPlaceId: 'pl_marinabay',
          primaryPlaceName: 'Marina Bay, Singapore',
          hashtags: ['#Singapore', '#CityTrip', '#MarinaBay'],
          likedBy: {'u_thuha', 'u_lananh'},
          sharesCount: 19,
          media: [
            V7PostMedia(
              assetPath: imgSingapore,
              placeId: 'pl_marinabay',
              placeName: 'Marina Bay & Gardens by the Bay',
            ),
            V7PostMedia(
              assetPath: imgGardens,
              placeId: 'pl_marinabay',
              placeName: 'Gardens by the Bay',
            ),
          ],
        ),
        V7Post(
          id: 'post_dalat',
          authorId: 'u_minhduc',
          createdAtLabel: '2 ngày trước',
          caption:
              'Sáng sớm ở cao nguyên Lâm Viên: sương mỏng phủ qua đồi chè và rừng thông. Chuyến đi ngắn 3 ngày 2 đêm nhưng nạp lại năng lượng cực kỳ hiệu quả cho cả nhóm.',
          primaryPlaceId: 'pl_dalat',
          primaryPlaceName: 'Đà Lạt, Lâm Đồng',
          hashtags: ['#DaLat', '#SanMay', '#WeekendTrip'],
          likedBy: {'u_phuc', 'u_thuha'},
          sharesCount: 15,
          media: [
            V7PostMedia(
              assetPath: imgDaLat,
              placeId: 'pl_dalat',
              placeName: 'Hồ Xuân Hương',
            ),
            V7PostMedia(
              assetPath: '',
              placeId: 'pl_dalat',
              placeName: 'Đà Lạt',
            ),
          ],
        ),
        V7Post(
          id: 'post_appeal_dalat',
          authorId: 'u_minhduc',
          createdAtLabel: '3 ngày trước',
          caption: 'Nhật ký Đà Lạt: một buổi sáng đi bộ quanh hồ Xuân Hương.',
          primaryPlaceId: 'pl_dalat',
          primaryPlaceName: 'Hồ Xuân Hương',
          hashtags: ['#DaLat'],
          isTakenDown: true,
          media: [V7PostMedia(assetPath: imgDaLat, placeId: 'pl_dalat')],
        ),
        V7Post(
          id: 'post_missing_media',
          authorId: 'u_lananh',
          createdAtLabel: '4 ngày trước',
          caption:
              'Nhật ký ngắn về cung đường đèo Hải Vân trong điều kiện mạng yếu — bài viết kiểm thử hiển thị dự phòng (fallback) khi ảnh gốc chưa tải được hoặc không khả dụng.',
          primaryPlaceId: 'pl_missing',
          primaryPlaceName: 'Đèo Hải Vân',
          hashtags: ['#HaiVanPass', '#Roadtrip'],
          likedBy: {'u_phuc'},
          sharesCount: 3,
          media: [
            V7PostMedia(
              assetPath: '',
              placeId: 'pl_missing',
              placeName: 'Điểm dừng chân Đèo Hải Vân',
              isMissing: true,
            ),
          ],
        ),
      ];

  /// Includes 100 comments on `post_hoian` to test dense comment list & thread replies.
  static List<V7Comment> comments() {
    final base = <V7Comment>[
      const V7Comment(
        id: 'cm_1',
        postId: 'post_hoian',
        authorId: 'u_minhduc',
        body: 'Ánh sáng đẹp quá! Bạn chụp góc này vào khung giờ mấy giờ vậy?',
        createdAtLabel: '2 giờ trước',
        likedBy: {'u_thuha', 'u_phuc'},
      ),
      const V7Comment(
        id: 'cm_2',
        postId: 'post_hoian',
        authorId: 'u_thuha',
        parentCommentId: 'cm_1',
        body: '@minhduc Khoảng 17:20 đó bạn, lúc trời vừa chuyển xanh đậm và đèn lồng bắt đầu sáng.',
        createdAtLabel: '1 giờ trước',
        likedBy: {'u_minhduc'},
      ),
      const V7Comment(
        id: 'cm_3',
        postId: 'post_hoian',
        authorId: 'u_lananh',
        body: 'Cho mình xin lịch trình Hội An 3 ngày để cuối tháng đi cùng gia đình nhé!',
        createdAtLabel: '1 giờ trước',
        likedBy: {'u_phuc'},
      ),
      const V7Comment(
        id: 'cm_4',
        postId: 'post_hoian',
        authorId: 'u_thuha',
        parentCommentId: 'cm_3',
        body: '@lananh Mình có đính kèm bản lịch trình công khai ngay dưới bài viết rồi đó, bạn nhấn "Dùng lịch trình này" để sao chép độc lập nha.',
        createdAtLabel: '45 phút trước',
      ),
    ];

    // Add 96 additional synthetic comments to hit 100 total on post_hoian
    for (var i = 5; i <= 100; i++) {
      base.add(
        V7Comment(
          id: 'cm_$i',
          postId: 'post_hoian',
          authorId: i % 3 == 0
              ? 'u_lananh'
              : (i % 2 == 0 ? 'u_minhduc' : 'u_phuc'),
          body: i % 5 == 0
              ? 'Ghi chú thực tế #$i: Nên đặt trước bàn tối ven sông Hoài nếu đi cuối tuần để tránh phải chờ lâu.'
              : 'Góc chụp #$i rất trong trẻo, đã lưu vào bộ sưu tập cho chuyến đi sắp tới!',
          createdAtLabel: '${(i % 20) + 1} giờ trước',
        ),
      );
    }
    return base;
  }

  static List<V7Story> stories() => [
        V7Story(
          id: 'st_1',
          authorId: 'u_thuha',
          mediaAsset: imgDaLat,
          overlayText: 'Một buổi sáng bên hồ Xuân Hương',
          createdAtLabel: '2 giờ trước',
          expiresAt: DateTime.now().add(const Duration(hours: 22)),
          placeId: 'pl_dalat',
          placeName: 'Đà Lạt, Lâm Đồng',
        ),
        V7Story(
          id: 'st_2',
          authorId: 'u_minhduc',
          mediaAsset: imgSonTra,
          overlayText: 'Nắng sớm trên bán đảo Sơn Trà',
          createdAtLabel: '4 giờ trước',
          expiresAt: DateTime.now().add(const Duration(hours: 20)),
          placeId: 'pl_danang',
          placeName: 'Đà Nẵng',
        ),
        V7Story(
          id: 'st_3',
          authorId: 'u_lananh',
          mediaAsset: imgHoiAnEvening,
          overlayText: 'Phố đèn lồng Hội An buổi tối',
          createdAtLabel: '6 giờ trước',
          expiresAt: DateTime.now().add(const Duration(hours: 18)),
          placeId: 'pl_hoian',
          placeName: 'Phố cổ Hội An',
        ),
        V7Story(
          id: 'st_4',
          authorId: 'u_phuc',
          mediaAsset: imgSingapore,
          overlayText: 'Dạo bộ quanh Marina Bay',
          createdAtLabel: '8 giờ trước',
          expiresAt: DateTime.now().add(const Duration(hours: 16)),
          placeId: 'pl_marinabay',
          placeName: 'Marina Bay, Singapore',
        ),
        V7Story(
          id: 'st_archive_phuc',
          authorId: 'u_phuc',
          mediaAsset: imgHaLong,
          overlayText: 'Một buổi chiều trên vịnh Hạ Long',
          createdAtLabel: '2 ngày trước',
          expiresAt: DateTime.now().subtract(const Duration(days: 1)),
          placeId: 'pl_halong',
          placeName: 'Vịnh Hạ Long',
        ),
      ];

  static List<V7LivingGuide> guides() => const [
        V7LivingGuide(
          id: 'gd_dalat_3n2d',
          authorId: 'u_thuha',
          title: 'Đà Lạt 2 ngày cho người đi lần đầu',
          destination: 'Đà Lạt, Lâm Đồng',
          subtitle: 'Lịch trình chậm rãi, điểm ăn uống địa phương và mẹo tránh đông vào cuối tuần.',
          coverAsset: imgDaLat,
          updatedAtLabel: 'Cập nhật 2 ngày trước',
          durationLabel: '2 ngày · 4 hoạt động',
          suitableFor: 'Nhóm bạn & cặp đôi',
          whyGo:
              'Đà Lạt lý tưởng cho những ai muốn tạm rời nhịp sống hối hả. Khí hậu mát lành, nhiều quán cà phê nhìn ra thung lũng thông và lịch trình rất dễ tùy chỉnh theo sức đi của từng nhóm.',
          tips: [
            'Đi đồi chè Cầu Đất trước 06:00 để gặp sương và tránh nắng gắt.',
            'Thuê xe máy nên chọn xe số nếu đi các tuyến dốc ngoại ô.',
            'Buổi tối nhiệt độ xuống nhanh, luôn mang theo áo khoác gió.',
          ],
          linkedPlaceIds: ['pl_dalat', 'pl_caudat'],
          likesCount: 2410,
          savesCount: 890,
          proposals: [
            V7GuideProposal(
              id: 'prop_1',
              authorId: 'u_minhduc',
              summary: 'Đề xuất cập nhật giờ mở cửa quán cà phê đồi chè từ 05:30 thay vì 06:00.',
              status: 'pending',
              createdAtLabel: 'Hôm qua',
            ),
          ],
          days: [
            V7TripDay(
              dayNumber: 1,
              dateLabel: 'Ngày 1',
              title: 'Trung tâm Đà Lạt & Hồ Xuân Hương',
              activities: [
                V7TripActivity(
                  id: 'gd_d1_1',
                  timeRange: '08:30 – 10:30',
                  title: 'Dạo bộ Hồ Xuân Hương & Quảng trường Lâm Viên',
                  subtitle: 'Trung tâm thành phố',
                  category: 'Tham quan',
                  placeId: 'pl_dalat',
                  thumbnailAsset: imgDaLat,
                ),
                V7TripActivity(
                  id: 'gd_d1_2',
                  timeRange: '15:00 – 17:30',
                  title: 'Cà phê thung lũng rừng thông',
                  subtitle: 'Khu vực đèo Prenn',
                  category: 'Trải nghiệm',
                  thumbnailAsset: '',
                ),
              ],
            ),
            V7TripDay(
              dayNumber: 2,
              dateLabel: 'Ngày 2',
              title: 'Săn mây & ẩm thực địa phương',
              activities: [
                V7TripActivity(
                  id: 'gd_d2_1',
                  timeRange: '05:30 – 08:00',
                  title: 'Đồi chè Cầu Đất đón bình minh',
                  subtitle: 'Vùng chè phía đông Đà Lạt',
                  category: 'Thiên nhiên',
                  placeId: 'pl_caudat',
                ),
                V7TripActivity(
                  id: 'gd_d2_2',
                  timeRange: '18:30 – 20:30',
                  title: 'Lẩu gà lá é & dạo chợ đêm',
                  subtitle: 'Trung tâm Đà Lạt',
                  category: 'Ẩm thực',
                  thumbnailAsset: '',
                ),
              ],
            ),
          ],
        ),
        V7LivingGuide(
          id: 'gd_hoian_3n2d',
          authorId: 'u_minhduc',
          title: 'Đà Nẵng – Hội An 2 ngày · Biển xanh và phố cổ',
          destination: 'Đà Nẵng – Hội An',
          subtitle: 'Kết hợp cung đường biển Sơn Trà với buổi tối thư thả trong lòng phố cổ.',
          coverAsset: imgHoiAn,
          updatedAtLabel: 'Cập nhật 4 ngày trước',
          durationLabel: '2 ngày · 2 hoạt động',
          suitableFor: 'Gia đình & nhóm bạn',
          whyGo:
              'Khoảng cách di chuyển ngắn (~30km giữa Đà Nẵng và Hội An) giúp lịch trình nhẹ nhàng, phù hợp cả người lớn tuổi lẫn trẻ nhỏ.',
          tips: [
            'Mua vé tham quan phố cổ tại quầy chính thức trước khi vào nhà cổ.',
            'Sáng sớm 06:30–08:00 là khung giờ yên tĩnh nhất ở Hội An.',
          ],
          linkedPlaceIds: ['pl_danang', 'pl_hoian'],
          likesCount: 1840,
          savesCount: 620,
          days: [
            V7TripDay(
              dayNumber: 1,
              dateLabel: 'Ngày 1',
              title: 'Sơn Trà & Mỹ Khê',
              activities: [
                V7TripActivity(
                  id: 'gh_1',
                  timeRange: '09:00 – 11:30',
                  title: 'Bán đảo Sơn Trà',
                  subtitle: 'Đà Nẵng',
                  category: 'Tham quan',
                  placeId: 'pl_danang',
                  thumbnailAsset: imgSonTra,
                ),
              ],
            ),
            V7TripDay(
              dayNumber: 2,
              dateLabel: 'Ngày 2',
              title: 'Phố cổ Hội An',
              activities: [
                V7TripActivity(
                  id: 'gh_2',
                  timeRange: '15:30 – 19:30',
                  title: 'Phố cổ Hội An & đèn lồng',
                  subtitle: 'Quảng Nam',
                  category: 'Văn hoá',
                  placeId: 'pl_hoian',
                  thumbnailAsset: imgHoiAn,
                ),
              ],
            ),
          ],
        ),
      ];

  static List<V7Collection> collections() => const [
        V7Collection(
          id: 'col_asia',
          ownerId: 'u_phuc',
          name: 'Wishlist châu Á',
          coverAsset: imgSingapore,
        ),
        V7Collection(
          id: 'col_beach',
          ownerId: 'u_phuc',
          name: 'Biển và đảo',
          coverAsset: imgHaLong,
        ),
        V7Collection(
          id: 'col_heritage',
          ownerId: 'u_phuc',
          name: 'Di sản & Phố cổ',
          coverAsset: imgHoiAn,
        ),
        V7Collection(
          id: 'col_food',
          ownerId: 'u_phuc',
          name: 'Quán ngon & Cẩm nang',
          coverAsset: '',
          isPrivate: false,
        ),
      ];

  /// 50 saved items (including 1 unavailable source item) for dense Saved stress testing.
  static List<V7SavedItem> savedItems() {
    final items = <V7SavedItem>[
      const V7SavedItem(
        id: 'sv_1',
        kind: V7SavedKind.place,
        targetId: 'pl_hoian',
        title: 'Phố cổ Hội An',
        subtitle: 'Quảng Nam · Văn hoá',
        thumbnailAsset: imgHoiAn,
        collectionId: 'col_heritage',
      ),
      const V7SavedItem(
        id: 'sv_2',
        kind: V7SavedKind.place,
        targetId: 'pl_danang',
        title: 'Bán đảo Sơn Trà & Đà Nẵng',
        subtitle: 'Đà Nẵng · Biển & nghỉ dưỡng',
        thumbnailAsset: imgSonTra,
        collectionId: 'col_beach',
      ),
      const V7SavedItem(
        id: 'sv_3',
        kind: V7SavedKind.place,
        targetId: 'pl_dalat',
        title: 'Hồ Xuân Hương',
        subtitle: 'Lâm Đồng · Thiên nhiên',
        thumbnailAsset: imgDaLat,
        collectionId: 'col_asia',
      ),
      const V7SavedItem(
        id: 'sv_4',
        kind: V7SavedKind.guide,
        targetId: 'gd_dalat_3n2d',
        title: 'Đà Lạt 3N2Đ — Lịch trình cho người đi lần đầu',
        subtitle: 'Cẩm nang bởi Thu Hà',
        thumbnailAsset: imgDaLat,
        collectionId: 'col_food',
      ),
      const V7SavedItem(
        id: 'sv_5',
        kind: V7SavedKind.post,
        targetId: 'post_hoian',
        title: 'Hội An lúc hoàng hôn thật sự rất bình yên',
        subtitle: 'Bài viết bởi @thu.ha',
        thumbnailAsset: imgHoiAnEvening,
        collectionId: 'col_heritage',
      ),
      const V7SavedItem(
        id: 'sv_6',
        kind: V7SavedKind.publication,
        targetId: 'pub_hoian_3n2d',
        title: 'Đà Nẵng – Hội An 3 ngày 2 đêm (Snapshot)',
        subtitle: 'Lịch trình có thể sao chép độc lập',
        thumbnailAsset: imgHoiAn,
        collectionId: 'col_heritage',
      ),
      const V7SavedItem(
        id: 'sv_unavailable',
        kind: V7SavedKind.post,
        targetId: 'post_deleted_999',
        title: 'Nội dung gốc đã bị xoá hoặc thu hồi quyền xem',
        subtitle: 'Không còn khả dụng từ tác giả',
        thumbnailAsset: '',
        collectionId: 'col_food',
        isUnavailable: true,
      ),
    ];

    final cyclePlaces = [
      ('pl_halong', 'Vịnh Hạ Long', 'Quảng Ninh', imgHaLong, 'col_beach'),
      ('pl_marinabay', 'Marina Bay & Gardens', 'Singapore', imgSingapore, 'col_asia'),
      ('pl_sapa', 'Sapa & Bản Cát Cát', 'Lào Cai', '', 'col_heritage'),
      ('pl_tokyo', 'Tokyo — Asakusa', 'Nhật Bản', '', 'col_asia'),
      ('pl_santorini', 'Santorini — Oia', 'Hy Lạp', '', 'col_beach'),
    ];
    for (var i = items.length + 1; i <= 50; i++) {
      final p = cyclePlaces[i % cyclePlaces.length];
      items.add(
        V7SavedItem(
          id: 'sv_$i',
          kind: V7SavedKind.place,
          targetId: p.$1,
          title: '${p.$2} (Mục đã lưu #$i)',
          subtitle: p.$3,
          thumbnailAsset: p.$4,
          collectionId: p.$5,
        ),
      );
    }
    return items;
  }

  static List<V7Conversation> conversations() => const [
        V7Conversation(
          id: 'conv_trip_danang',
          title: 'Chuyến Đà Nẵng – Hội An',
          kind: V7ConversationKind.tripGroup,
          participantIds: ['u_phuc', 'u_minhduc', 'u_thuha'],
          avatarAsset: '',
          tripId: 'trip_danang',
          unreadCount: 2,
          messages: [
            V7Message(
              id: 'm_1',
              senderId: 'u_minhduc',
              body: 'Mình vừa cập nhật giờ đi Phố cổ Hội An vào Ngày 2, mọi người xem ổn chưa nhé!',
              timeLabel: '10:12',
              attachedTripId: 'trip_danang',
            ),
            V7Message(
              id: 'm_2',
              senderId: 'u_thuha',
              body: 'Ổn lắm luôn! Để mình thêm quán ăn trưa Cao lầu gần đó vào ghi chú.',
              timeLabel: '10:18',
            ),
          ],
        ),
        V7Conversation(
          id: 'conv_thuha',
          title: 'Thu Hà',
          kind: V7ConversationKind.direct,
          participantIds: ['u_phuc', 'u_thuha'],
          avatarAsset: '',
          unreadCount: 0,
          messages: [
            V7Message(
              id: 'm_3',
              senderId: 'u_thuha',
              body: 'Mình gửi bạn bản snapshot lịch trình Hội An 3N2Đ mới xuất bản nè.',
              timeLabel: 'Hôm qua',
              attachedPublicationId: 'pub_hoian_3n2d',
            ),
          ],
        ),
        V7Conversation(
          id: 'conv_req_quanghuy',
          title: 'Quang Huy (Tin nhắn chờ)',
          kind: V7ConversationKind.request,
          participantIds: ['u_phuc', 'u_quanghuy'],
          avatarAsset: '',
          unreadCount: 1,
          requestAccepted: false,
          messages: [
            V7Message(
              id: 'm_4',
              senderId: 'u_quanghuy',
              body: 'Chào Phúc, mình thấy lịch trình Xuyên Việt của bạn hay quá, cho mình hỏi về chặng Huế nhé!',
              timeLabel: '2 giờ trước',
            ),
          ],
        ),
      ];

  static List<V7Notification> notifications() => const [
        V7Notification(
          id: 'n_1',
          type: 'trip_invite',
          actorId: 'u_minhduc',
          actorName: 'Minh Đức',
          actorAvatar: '',
          message: 'đã cập nhật Ngày 2 trong chuyến đi "Đà Nẵng – Hội An".',
          timeLabel: '10 phút trước',
          targetRoute: '/trips/trip_danang/planner',
        ),
        V7Notification(
          id: 'n_2',
          type: 'comment',
          actorId: 'u_lananh',
          actorName: 'Lan Anh',
          actorAvatar: '',
          message: 'đã bình luận về bài viết Hội An: "Cho mình xin lịch trình nhé!"',
          timeLabel: '1 giờ trước',
          targetRoute: '/post/post_hoian?comment=cm_3',
        ),
        V7Notification(
          id: 'n_3',
          type: 'guide_edit',
          actorId: 'u_minhduc',
          actorName: 'Minh Đức',
          actorAvatar: '',
          message: 'đã gửi đề xuất chỉnh sửa cho cẩm nang "Đà Lạt 3N2Đ".',
          timeLabel: '3 giờ trước',
          targetRoute: '/guide/gd_dalat_3n2d',
        ),
        V7Notification(
          id: 'n_4',
          type: 'follow',
          actorId: 'u_thuha',
          actorName: 'Thu Hà',
          actorAvatar: '',
          message: 'đã lưu cẩm nang của bạn vào bộ sưu tập.',
          timeLabel: 'Hôm qua',
          targetRoute: '/profile/thu.ha',
          isRead: true,
        ),
      ];

  static List<V7ModerationItem> moderationQueue() => const [
        V7ModerationItem(
          id: 'mod_1',
          kind: 'post_report',
          targetId: 'post_missing_media',
          targetTitle: 'Bài viết Đèo Hải Vân (@lananh)',
          reason: 'Ảnh bị lỗi / báo cáo spam liên kết',
          reporterHandle: 'minhduc',
          status: V7ModerationStatus.open,
        ),
        V7ModerationItem(
          id: 'mod_2',
          kind: 'appeal',
          targetId: 'post_appeal_dalat',
          targetTitle: 'Khiếu nại mở lại bài viết Đà Lạt',
          reason: 'Tác giả xác nhận ảnh gốc tự chụp',
          reporterHandle: 'minhduc',
          status: V7ModerationStatus.appealPending,
        ),
        V7ModerationItem(
          id: 'mod_3',
          kind: 'catalog_correction',
          targetId: 'pl_hoian',
          targetTitle: 'Hiệu chỉnh giờ mở cửa Phố cổ Hội An',
          reason: 'Giờ tham quan phụ thuộc từng điểm trong khu phố cổ.',
          reporterHandle: 'thu.ha',
          status: V7ModerationStatus.open,
          correction: (
            openingHours: 'Tuỳ điểm tham quan. Kiểm tra giờ mở cửa tại điểm đến.',
            priceHint: null,
          ),
        ),
      ];
}
