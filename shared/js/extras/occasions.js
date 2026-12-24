// Nội dung theo dịp: đề tạo dáng cho từng tấm và câu chúc/quẻ in trên dải ảnh.
// Thêm dịp mới: thêm một mục vào OCCASIONS (quẻ nên dưới khoảng 70 ký tự để vừa 2 dòng trên dải ảnh).

const COMMON_PROMPTS = [
  "Cả nhóm làm mặt ngầu",
  "Ai cũng nhìn sang người bên trái",
  "Giả vờ vừa nghe tin động trời",
  "Tạo hình trái tim bằng tay",
  "Mặt nghiêm túc như chụp ảnh thẻ",
  "Cười to hết cỡ",
  "Làm dáng siêu anh hùng",
  "Nhắm mắt, chu môi",
  "Người cao nhất đứng giữa",
  "Mỗi người một biểu cảm khác nhau",
  "Chỉ tay vào ống kính",
  "Giả vờ đang chạy trốn",
];

export const OCCASIONS = [
  {
    key: "tet",
    label: "Tết",
    fortuneTitle: "QUẺ ĐẦU NĂM",
    prompts: [
      "Giả vờ vừa nhận được lì xì to",
      "Chắp tay chúc Tết thật lễ phép",
      "Ăn miếng bánh chưng tưởng tượng",
      "Bắn pháo hoa bằng tay",
      "Cả nhà khoe áo mới",
      "Làm mặt khi bị hỏi bao giờ lấy vợ/chồng",
      "Ôm chặt người bên cạnh",
      "Đếm tiền lì xì thật nhanh",
      "Múa lân bằng tay",
      "Giơ ngón cái: năm nay hết sảy",
    ],
    fortunes: [
      "Năm nay lộc đến bất ngờ, nhớ đừng tiêu hết trong tuần.",
      "Đi đâu cũng gặp quý nhân, nhất là quý nhân phát lì xì.",
      "Công việc thuận buồm, chỉ cần dậy sớm hơn chút xíu.",
      "Sức khỏe dồi dào, ăn bao nhiêu bánh chưng cũng không lo.",
      "Tình duyên phơi phới, có người đang để ý bạn đó.",
      "Tiền vào như nước, tiền ra nhỏ giọt như phin cà phê.",
      "Học đâu nhớ đó, thi đâu đỗ đó.",
      "Nhà cửa êm ấm, cười nhiều hơn năm ngoái gấp đôi.",
      "Năm nay đi xa, gặp toàn chuyện vui và đồ ăn ngon.",
      "Mọi điều ước đầu năm đều có cơ hội thành thật.",
      "Bớt lo một chút, mọi chuyện sẽ ổn thôi.",
      "Gieo việc tốt hôm nay, gặt điều hay cả năm.",
    ],
  },
  {
    key: "noel",
    label: "Giáng sinh",
    fortuneTitle: "LỜI CHÚC GIÁNG SINH",
    prompts: [
      "Giả vờ đang mở quà",
      "Làm tuần lộc với hai tay trên đầu",
      "Ông già Noel cười ho ho ho",
      "Run cập cập vì tuyết rơi",
      "Ôm nhau sưởi ấm",
      "Ngước nhìn tuyết rơi",
      "Rung chuông leng keng",
      "Ném tuyết vào người bên cạnh",
    ],
    fortunes: [
      "Ông già Noel đã ghi tên bạn vào danh sách ngoan.",
      "Món quà tuyệt nhất năm nay đang trên đường tới.",
      "Một mùa đông ấm áp, nhiều cái ôm và bánh ngọt.",
      "Ước gì được nấy, miễn là ước nhỏ thôi.",
      "Năm mới sắp tới sẽ còn vui hơn đêm nay.",
      "Có người đang chuẩn bị bất ngờ cho bạn đó.",
    ],
  },
  {
    key: "birthday",
    label: "Sinh nhật",
    fortuneTitle: "ĐIỀU ƯỚC SINH NHẬT",
    prompts: [
      "Thổi nến tưởng tượng",
      "Cả nhóm chỉ vào nhân vật chính",
      "Giả vờ bị bôi kem lên mặt",
      "Hát chúc mừng sinh nhật thật to",
      "Bế nhân vật chính lên (hoặc giả vờ)",
      "Làm mặt khi nhìn thấy số tuổi",
      "Khoe quà to nhất",
      "Đội mũ sinh nhật tưởng tượng",
    ],
    fortunes: [
      "Tuổi mới: giỏi hơn, xinh hơn, và ngủ ngon hơn.",
      "Điều ước vừa rồi sẽ thành thật, đừng kể với ai nhé.",
      "Một năm toàn tin vui và bánh kem không giới hạn.",
      "Thêm một tuổi, thêm một vạn lý do để cười.",
      "Năm nay có chuyến đi đáng nhớ đang chờ bạn.",
      "Bạn bè quanh đây đều mong bạn hạnh phúc.",
    ],
  },
  {
    key: "wedding",
    label: "Cưới hỏi",
    fortuneTitle: "LỜI CHÚC TRĂM NĂM",
    prompts: [
      "Cả nhóm hướng tim về cô dâu chú rể",
      "Giả vờ bắt được hoa cưới",
      "Nâng ly chúc mừng",
      "Thì thầm bí mật với cô dâu chú rể",
      "Làm mặt khi nghe chuyện tình của hai bạn",
      "Vỗ tay thật to",
      "Ôm vai nhau như gia đình",
      "Cúi chào như khách quý",
    ],
    fortunes: [
      "Trăm năm hạnh phúc, ngày nào cũng như hôm nay.",
      "Sớm có tin vui, nhà thêm tiếng cười.",
      "Cãi nhau ít, ôm nhau nhiều, ăn ngon mỗi ngày.",
      "Người đến dự hôm nay sẽ gặp may cả năm.",
      "Mai này đến lượt bạn, nhớ mời cả nhóm nhé.",
      "Yêu thương đong đầy, tiền bạc cũng đầy theo.",
    ],
  },
  {
    key: "reunion",
    label: "Họp lớp, bạn bè",
    fortuneTitle: "LỜI CHÚC HỘI NGỘ",
    prompts: [
      "Tạo dáng như ảnh kỷ yếu ngày xưa",
      "Giả vờ đang bị cô giáo gọi lên bảng",
      "Khoác vai nhau như hồi đi học",
      "Làm mặt khi nhớ lại điểm thi",
      "Giơ tay phát biểu",
      "Người nhỏ con nhất đứng trên cùng",
      "Bắt chước biệt danh hồi xưa",
      "Cùng hô khẩu hiệu của lớp",
    ],
    fortunes: [
      "Năm sau gặp lại, ai cũng thành công hơn bây giờ.",
      "Tình bạn này còn bền hơn cả wifi nhà bạn.",
      "Người bạn đứng cạnh sẽ giúp bạn một việc lớn.",
      "Lần tụ tập tới sẽ đông đủ và vui hơn nữa.",
      "Thanh xuân chưa hết, chỉ đang đổi chỗ ngồi.",
      "Bạn vẫn đẹp như ngày đầu nhập học.",
    ],
  },
  {
    key: "general",
    label: "Dịp khác",
    fortuneTitle: "LỜI CHÚC",
    prompts: [],
    fortunes: [
      "Hôm nay là một ngày đẹp để bắt đầu điều mới.",
      "Có tin vui đang đến, cứ chờ xem.",
      "Nụ cười hôm nay sẽ còn được nhắc lại rất lâu.",
      "Người đứng cạnh bạn là một món quà.",
      "Mọi chuyện rồi sẽ ổn, và còn vui hơn mong đợi.",
      "Bạn đang làm tốt hơn bạn nghĩ đó.",
      "Một chuyến đi vui đang chờ bạn phía trước.",
      "Ăn ngon, ngủ kỹ, cười nhiều là đủ giàu rồi.",
    ],
  },
];

export const DEFAULT_OCCASION = "general";

export function getOccasion(key) {
  return OCCASIONS.find((occasion) => occasion.key === key) ?? OCCASIONS.find((o) => o.key === DEFAULT_OCCASION);
}

/** n đề tạo dáng không trùng nhau (hết thì xáo lại), trộn đề riêng của dịp với đề chung. */
export function pickPrompts(occasionKey, count, random = Math.random) {
  const pool = [...getOccasion(occasionKey).prompts, ...COMMON_PROMPTS];
  const result = [];
  let bag = [];
  while (result.length < count) {
    if (!bag.length) bag = shuffle(pool, random);
    result.push(bag.pop());
  }
  return result;
}

/** n câu chúc khác nhau (một câu cho mỗi bản dải trên tờ in). */
export function pickFortunes(occasionKey, count, random = Math.random) {
  const occasion = getOccasion(occasionKey);
  const bag = shuffle(occasion.fortunes, random);
  return Array.from({ length: count }, (_, i) => ({ title: occasion.fortuneTitle, text: bag[i % bag.length] }));
}

function shuffle(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
