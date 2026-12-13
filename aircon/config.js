/*
 * 店家設定檔：換成真客戶時，主要改這個檔案。
 * 另外 index.html 最上面的「SEO 區塊」（標題、描述、JSON-LD）也要一起改，見專案內的 產品/說明/aircon.md（不公開）。
 *
 * 文字裡不要用半形雙引號 "，要用的話改成「」。
 */
window.SHOP_CONFIG = {
  // 示範版開關：true 會顯示「示範版」標籤和說明。正式上線改成 false。
  isDemo: true,

  // 瀏覽器存預約資料用的名稱。每個客戶要不一樣，避免同一台手機看兩個 demo 時資料混在一起。
  storageKey: "ades-demo-v1",

  // ---- 店家基本資料 ----
  shopName: "阿德師冷氣水電",
  masterName: "阿德師",            // 師傅稱呼，會用在 LINE 確認訊息「您好，我是阿德師…」
  logoText: "德",                  // 左上角圓角方塊裡的字，1 個字最好看
  eyebrow: "雲林斗六｜冷氣・水電師傅",
  tagline: "斗六在地 15 年，冷氣水電到府服務",
  intro: "冷氣清洗、安裝移機、冷氣不冷，到漏水、跳電、熱水器沒熱水，線上預約或打通電話，師傅到府處理。",
  phone: "05-000-0000",

  // LINE 官方帳號 ID（含 @，例如 "@123abcde"）。
  // 空字串：LINE 按鈕改用「分享訊息」網址，客人自己選要傳給誰（示範用）。
  // 有填：「加 LINE」開啟加好友頁，「傳預約」直接開啟和官方帳號的聊天並帶入預約內容。
  lineOaId: "",

  // ---- 營業時間 ----
  hours: [
    { days: "週一～週六", time: "08:00–20:00" },
    { days: "週日", time: "09:00–17:00（預約制）" }
  ],
  hoursNote: "師傅施工時常常接不到電話，用線上預約或 LINE 留言最快，收工就會回覆。",

  // ---- 預約設定 ----
  bookingDays: 14,       // 客人可以選未來幾天
  closedWeekdays: [],    // 公休日，0 = 週日、1 = 週一 … 6 = 週六，例如週日公休填 [0]
  slots: [
    { id: "am",  label: "上午", range: "8–12 點", defaultTime: "上午 10 點左右" },
    { id: "pm",  label: "下午", range: "1–5 點",  defaultTime: "下午 2 點左右" },
    { id: "eve", label: "晚上", range: "6–8 點",  defaultTime: "晚上 6 點半左右" }
  ],

  // ---- 服務區域 ----
  baseTown: "斗六",
  areas: ["斗六", "斗南", "虎尾", "林內", "莿桐", "古坑", "大埤", "土庫"],

  // ---- 服務項目和參考價 ----
  // group：aircon = 冷氣、plumbing = 水電
  // icon：split 分離式、window 窗型、tool 扳手、thermo 溫度計、drop 水滴、bolt 閃電、flame 火焰
  // askUnits：true 的話，預約表單會問「冷氣台數」
  // note：（選填）這一項價格下方的小字；沒填就用 priceNote。
  //   固定做法的服務（清洗、安裝）標「起」價；要看現場的（修理、抓漏）只標到府檢查費＋折抵說明。
  //   師傅不想公開價格的話，price 寫 "現場報價"、unit 留空即可。
  groups: { aircon: "冷氣", plumbing: "水電" },
  priceNote: "參考價，現場看過再報價",
  services: [
    {
      id: "clean-split", group: "aircon", icon: "split", askUnits: true,
      name: "分離式冷氣清洗", price: "NT$1,800 起", unit: "／台",
      desc: "拆洗濾網、鰭片、送風輪，有霉味、出風變小都該洗了。"
    },
    {
      id: "clean-window", group: "aircon", icon: "window", askUnits: true,
      name: "窗型冷氣清洗", price: "NT$1,200 起", unit: "／台",
      desc: "整台拆下來洗，順便檢查排水和噪音。"
    },
    {
      id: "install", group: "aircon", icon: "tool", askUnits: true,
      name: "冷氣安裝／移機", price: "NT$3,000 起", unit: "／台",
      desc: "新機安裝、搬家移機、舊機回收，管線拉得整齊。"
    },
    {
      id: "ac-repair", group: "aircon", icon: "thermo", askUnits: true,
      name: "冷氣不冷檢修", price: "NT$600", unit: "到府檢查費", note: "決定修理就折抵，修理費看過再報價",
      desc: "冷氣不冷、滴水、有怪聲、遙控沒反應，到府找原因。"
    },
    {
      id: "leak", group: "plumbing", icon: "drop", askUnits: false,
      name: "漏水抓漏", price: "NT$1,000", unit: "到府檢查費", note: "決定施工就折抵，工程費看過再報價",
      desc: "天花板滲水、牆壁壁癌、水費突然變高，先抓漏再修。"
    },
    {
      id: "electric", group: "plumbing", icon: "bolt", askUnits: false,
      name: "跳電與配線", price: "NT$500", unit: "到府檢查費", note: "決定施工就折抵，工程費看過再報價",
      desc: "一開冷氣就跳電、插座燒焦、要加迴路或換開關。"
    },
    {
      id: "heater", group: "plumbing", icon: "flame", askUnits: false,
      name: "熱水器維修", price: "NT$500", unit: "到府檢查費", note: "決定修理就折抵，修理費看過再報價",
      desc: "熱水器沒熱水、點不著、水忽冷忽熱，修理或換新。"
    }
  ],

  // 首頁「你遇到哪個問題？」的四個快速按鈕，service 要對應上面的 id
  problems: [
    { label: "冷氣不冷", service: "ac-repair", icon: "thermo" },
    { label: "漏水", service: "leak", icon: "drop" },
    { label: "跳電", service: "electric", icon: "bolt" },
    { label: "熱水器沒熱水", service: "heater", icon: "flame" }
  ],

  // ---- 為什麼找我們（要換成店家真的做得到的承諾） ----
  promises: [
    { icon: "clipboard", title: "到府先報價", text: "看過現場才報價，你點頭了才動工。" },
    { icon: "tag", title: "說好的價錢不追加", text: "報價後不臨時加價；真的要多換零件，先問過你。" },
    { icon: "shield", title: "保固 90 天", text: "同一個問題 90 天內再發生，免費回來處理。" },
    { icon: "badge", title: "有證照", text: "冷凍空調、室內配線技術士證照，照規矩施工。" }
  ],

  // ---- 常見問題 ----
  faqs: [
    {
      q: "多久可以到？",
      a: "斗六市區通常當天或隔天就能到；斗南、虎尾、林內這些鄰近鄉鎮大約 1～2 天。6～9 月冷氣旺季比較滿，建議提早預約。急件請直接打電話。"
    },
    {
      q: "假日有服務嗎？",
      a: "週六正常服務，週日採預約制。晚上 6 點到 8 點也可以約，適合白天要上班的人。"
    },
    {
      q: "清洗要多久？",
      a: "分離式冷氣一台大約 1 到 1.5 小時，看機型和髒的程度。施工會鋪防水布，洗完把地板擦乾淨。"
    },
    {
      q: "師傅來看一趟要收錢嗎？",
      a: "清洗、安裝不收出門費。檢修類會收檢測費，現場決定要修的話，檢測費可以折抵維修費。"
    },
    {
      q: "我住的地方不在服務區域，可以叫嗎？",
      a: "可以先用 LINE 或電話問問看，順路的話師傅會盡量安排。"
    },
    {
      q: "可以怎麼付錢？",
      a: "現金、轉帳都可以，施工完成、你確認沒問題再付。"
    }
  ],

  // ---- 師傅後台：傳 LINE 確認時的訊息範本 ----
  // 可用的代號：{師傅} {稱呼} {服務} {日期} {時間}
  lineConfirmTemplate: "{稱呼}您好，我是{師傅}，您預約的{服務}，我 {日期} {時間}到，有問題再跟我說。"
};
