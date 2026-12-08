"use strict";

// Symbol, name, Sun (self), Moon (emotions), Ascendant (first impression), and playful suggestions.
const signs = [
  ["♈", "牡羊座", "喜歡先出發，遇到挑戰時容易被激起鬥志。", "情緒來得快，動一動或做點事就比較容易放鬆。", "初見時容易給人直接、有活力的印象。", "紅色髮圈", "珊瑚紅", "#f28383", "1、9"],
  ["♉", "金牛座", "重視穩定與舒服的節奏，擅長把喜歡的事慢慢做好。", "熟悉的事物和固定的生活節奏容易帶來安全感。", "初見時容易給人沉著、踏實的印象。", "帆布小袋", "苔蘚綠", "#a7c484", "2、6"],
  ["♊", "雙子座", "好奇心旺盛，喜歡聊天、提問和嘗試新點子。", "和人聊聊或把想法寫下來，常能幫助整理心情。", "初見時容易給人機靈、健談的印象。", "口袋筆記本", "檸檬黃", "#f5df80", "3、5"],
  ["♋", "巨蟹座", "在意彼此的感受，喜歡照顧熟悉的人和事物。", "熟悉的地方和信任的人，容易讓你感到安心。", "初見時容易給人溫和、細心的印象。", "貝殼吊飾", "珍珠白", "#f5e8df", "2、7"],
  ["♌", "獅子座", "喜歡表達創意，也樂於替身邊的人打氣。", "被真誠肯定時會很開心，也喜歡大方分享喜悅。", "初見時容易給人熱情、有自信的印象。", "星星徽章", "琥珀金", "#ffce74", "1、8"],
  ["♍", "處女座", "容易留意細節，喜歡整理資訊，把事情一步步完成。", "心情有點亂時，整理環境或列清單可能會好一些。", "初見時容易給人細心、有條理的印象。", "方格便條紙", "鼠尾草綠", "#b2c5a8", "4、6"],
  ["♎", "天秤座", "重視公平和協調，常會想想大家各自的需要。", "在舒服、和諧的互動中容易放鬆，也看重有人傾聽。", "初見時容易給人親切、好相處的印象。", "緞帶書籤", "玫瑰粉", "#f6afc6", "6、9"],
  ["♏", "天蠍座", "喜歡把感興趣的事弄懂，特別看重信任與承諾。", "感受常放在心裡，和信任的人聊起來才比較自在。", "初見時容易給人安靜、專注的印象。", "深紫小本子", "葡萄紫", "#c8a3ea", "4、8"],
  ["♐", "射手座", "喜歡探索新地方、新知識，也重視自由安排的空間。", "換個環境或規劃下一次小冒險，容易讓心情開朗。", "初見時容易給人爽朗、隨和的印象。", "地圖明信片", "天空藍", "#8fd2fb", "3、7"],
  ["♑", "摩羯座", "看重承諾和成果，常願意把長遠目標拆成一步步完成。", "有清楚的計畫或一段不被打擾的時間，會比較安心。", "初見時容易給人可靠、謹慎的印象。", "木質鉛筆", "暖棕色", "#d7aa89", "4、8"],
  ["♒", "水瓶座", "常有新角度，喜歡用自己的方式解題和交朋友。", "需要一點獨處空間來理清感受，也喜歡有想法的對話。", "初見時容易給人友善、有獨特想法的印象。", "幾何貼紙", "湖水綠", "#8cdbcf", "5、11"],
  ["♓", "雙魚座", "想像力豐富，容易察覺氣氛，常被故事或音樂吸引。", "聽歌、畫圖或安靜待一下，常能幫你整理心情。", "初見時容易給人柔和、有想像力的印象。", "小魚吊飾", "薰衣草紫", "#d3beff", "3、12"]
];

const places = {
  "臺北市": [25.037, 121.565], "新北市": [25.013, 121.465],
  "基隆市": [25.128, 121.742], "桃園市": [24.994, 121.301],
  "新竹市": [24.804, 120.968], "新竹縣": [24.839, 121.017],
  "苗栗縣": [24.560, 120.821], "臺中市": [24.161, 120.647],
  "彰化縣": [24.075, 120.544], "南投縣": [23.902, 120.689],
  "雲林縣": [23.699, 120.527], "嘉義市": [23.481, 120.452],
  "嘉義縣": [23.459, 120.293], "臺南市": [22.993, 120.185],
  "高雄市": [22.620, 120.312], "屏東縣": [22.551, 120.548],
  "宜蘭縣": [24.731, 121.763], "花蓮縣": [23.992, 121.620],
  "臺東縣": [22.756, 121.150], "澎湖縣": [23.571, 119.580],
  "金門縣": [24.433, 118.318], "連江縣": [26.160, 119.951]
};

const categories = [
  {
    key: "sun", title: "太陽星座", icon: "☉",
    description: "核心自我與目標，例如你重視什麼、想成為什麼樣的人。",
    hint: "填入西元生日後即可查詢。"
  },
  {
    key: "moon", title: "月亮星座", icon: "☽",
    description: "情緒反應與安全感，例如心情低落時，什麼事能讓你安心。",
    hint: "填入西元生日後即可查詢。"
  },
  {
    key: "rising", title: "上升星座", icon: "↗",
    description: "面對新環境時的表現，以及初次見面時給人的印象。",
    hint: "填入出生時間和地點後即可查詢。"
  }
];

// One public example per Sun sign, in the same order as signs.
const idolExamples = [
  ["KARINA", "aespa", "韓國", "2000-04-11", "https://smart.mnetjp.com/profile/caHYrF6fPuNR2Vn6dJNUQP"],
  ["MINJU", "ILLIT", "韓國", "2004-05-11", "https://beliftlab.com/artist/profile/ILLIT?lang=en"],
  ["賀峻霖", "時代少年團", "中國大陸", "2004-06-15", "https://www.iq.com/actor-info/%E8%B4%BA%E5%B3%BB%E9%9C%96-he-junlin-234472805?lang=zh_cn"],
  ["SUNOO", "ENHYPEN", "韓國", "2003-06-24", "https://beliftlab.com/artist/profile/enhypen"],
  ["王一博", "UNIQ 出道", "中國大陸", "1997-08-05", "https://www.iq.com/actor-info/%E7%8E%8B%E4%B8%80%E5%8D%9A-yibo-233528105?lang=zh_cn"],
  ["張員瑛", "IVE", "韓國", "2004-08-31", "https://ive-official.com/member/wonyoung/"],
  ["孟美岐", "曾為火箭少女101成員", "中國大陸", "1998-10-15", "https://www.iq.com/actor-info/%E5%AD%9F%E7%BE%8E%E5%B2%90-meng-mei-qi-237701805?lang=zh_cn"],
  ["王源", "TFBOYS", "中國大陸", "2000-11-08", "https://www.iq.com/actor-info/%E7%8E%8B%E6%BA%90-roy-215936505?lang=zh_cn"],
  ["馬嘉祺", "時代少年團", "中國大陸", "2002-12-12", "https://www.iq.com/actor-info/%E9%A9%AC%E5%98%89%E7%A5%BA-ma-jiaqi-213150005?lang=zh_cn"],
  ["WINTER", "aespa", "韓國", "2001-01-01", "https://aespa-official.jp/"],
  ["張藝凡", "曾為硬糖少女303成員", "中國大陸", "2000-02-10", "https://www.iq.com/actor-info/%E5%BC%A0%E8%89%BA%E5%87%A1-freya-242444805?lang=zh_cn"],
  ["BEOMGYU", "TOMORROW X TOGETHER", "韓國", "2001-03-13", "https://txt-official.jp/profile/BEOMGYU"]
];

const get = id => document.getElementById(id);
const form = get("birth-form");
const dateField = get("birth-date");
const timeField = get("birth-time");
const placeField = get("birth-place");
const customFields = get("custom-place");
const formError = get("form-error");
const taipeiClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});
const taipeiDateTime = utc => taipeiClock.format(utc).replace(" ", "T");
dateField.max = taipeiDateTime(Date.now()).slice(0, 10);

for (const name of Object.keys(places)) get("taiwan-places").append(new Option(name, name));
signs.forEach(([symbol], index) => {
  const angle = (index * 30 - 90) * Degrees;
  const mark = document.createElement("span");
  mark.textContent = symbol + "\uFE0E";
  mark.style.setProperty("--x", 50 + 43 * Math.cos(angle) + "%");
  mark.style.setProperty("--y", 50 + 43 * Math.sin(angle) + "%");
  get("wheel").append(mark);
});

function updatePlaceFields() {
  const custom = placeField.value === "custom";
  customFields.hidden = !custom;
  for (const field of customFields.querySelectorAll("[data-custom]")) {
    field.disabled = !custom;
    field.required = custom && field.id === "utc-offset";
  }
}

// Find the beginning of a Taipei civil day, including days with a midnight clock change.
function taipeiDayStart(date) {
  const midnight = Date.parse(date + "T00:00Z");
  let low = midnight - Day;
  let high = midnight + Day;
  while (high - low > 60000) {
    const mid = Math.floor((low + high) / 120000) * 60000;
    if (taipeiDateTime(mid).slice(0, 10) < date) low = mid;
    else high = mid;
  }
  return high;
}

function timeRange(date, time, offsetMinutes) {
  const midnight = Date.parse(date + "T00:00Z");
  if (offsetMinutes !== null) {
    const start = midnight - offsetMinutes * 60000;
    if (!time) return {start, end: start + Day - 1};
    const utc = Date.parse(date + "T" + time + "Z") - offsetMinutes * 60000;
    return {start: utc, end: utc};
  }

  const tomorrow = new Date(midnight + Day).toISOString().slice(0, 10);
  const start = taipeiDayStart(date);
  const end = taipeiDayStart(tomorrow) - 1;
  if (!time) return {start, end};

  const local = date + "T" + time;
  const offsets = new Set([start, end - 59999].map(utc =>
    Date.parse(taipeiDateTime(utc) + "Z") - utc
  ));
  const wallTime = Date.parse(local + "Z");
  const matches = [...offsets].map(offset => wallTime - offset)
    .filter(utc => taipeiDateTime(utc) === local)
    .sort((a, b) => a - b);
  if (matches.length === 0) return null;
  return {start: matches[0], end: matches.at(-1)};
}

function idolProfileLink(name, url) {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = name;
  link.setAttribute("aria-label", name + "的公開資料（另開視窗）");
  return link;
}

function renderIdolCatalog() {
  const grid = get("idol-grid");
  idolExamples.forEach(([name, group, region, birthday, url], index) => {
    const item = document.createElement("li");
    item.innerHTML = '<h3></h3><p class="idol-name"></p><p class="idol-group"></p><time></time>';
    item.querySelector("h3").textContent = signs[index][1];
    item.querySelector(".idol-name").append(idolProfileLink(name, url));
    item.querySelector(".idol-group").textContent = region + " · " + group;
    const date = item.querySelector("time");
    date.dateTime = birthday;
    date.textContent = birthday.replaceAll("-", " / ");
    grid.append(item);
  });
}

function resultCard(category, index, options, hint) {
  const card = document.createElement("article");
  card.className = "result-card " + category.key;
  card.innerHTML = '<h3></h3><p class="sign-meaning"></p><div class="result-symbol" aria-hidden="true"></div><p class="sign-name"></p><p class="sign-copy"></p>';
  card.querySelector("h3").textContent = category.title;
  card.querySelector(".sign-meaning").textContent = category.description;
  const sign = options.length === 1 ? signs[options[0]] : null;
  card.querySelector(".result-symbol").textContent = sign ? sign[0] + "\uFE0E" : category.icon;
  card.querySelector(".sign-name").textContent = options.length
    ? options.map(option => signs[option][1]).join("／")
    : "待查詢";
  card.querySelector(".sign-copy").textContent = sign?.[index + 2] ?? hint;
  if (category.key === "sun" && options.length) {
    const matches = document.createElement("p");
    matches.className = "idol-match";
    matches.append(options.length === 1 ? "同星座偶像 " : "兩個星座的偶像 ");
    options.forEach((option, position) => {
      const [name, , , , url] = idolExamples[option];
      if (position > 0) matches.append("、");
      matches.append(idolProfileLink(name, url));
    });
    card.append(matches);
  }
  return card;
}

function renderResults(options, hints) {
  get("result-cards").replaceChildren(...categories.map((category, index) =>
    resultCard(category, index, options[index], hints[index] || category.hint)
  ));
  renderLuckyReadings(options[0]);
}

function renderLuckyReadings(sunOptions) {
  const hint = get("lucky-hint");
  hint.hidden = sunOptions.length === 1;
  hint.textContent = sunOptions.length > 1
    ? "生日接近太陽星座交界，兩個星座的幸運提示都列在下方。"
    : "輸入生日並查看結果，就會顯示依太陽星座提供的幸運提示。";
  const template = get("lucky-reading");
  get("lucky-readings").replaceChildren(...sunOptions.map(index => {
    const sign = signs[index];
    const reading = template.content.cloneNode(true);
    reading.querySelector(".lucky-sign").textContent = sign[1];
    reading.querySelector(".lucky-item").textContent = sign[5];
    reading.querySelector(".lucky-color").textContent = sign[6];
    reading.querySelector(".lucky-swatch").style.setProperty("--swatch", sign[7]);
    reading.querySelector(".lucky-number").textContent = sign[8];
    return reading;
  }));
}

function boundaryHint(time, range) {
  if (!time) return "這一天接近星座交界，補上出生時間可縮小範圍。";
  if (range.start !== range.end) return "當日調整時鐘，這個時間有兩種可能。可自訂當時的 UTC 時差。";
  return "出生時刻接近星座交界，兩個星座皆有可能。";
}

function showReading() {
  const date = dateField.value;
  const time = timeField.value;
  const place = placeField.value;
  const custom = place === "custom";
  const offset = custom ? Math.round(get("utc-offset").valueAsNumber * 60) : null;
  const range = timeRange(date, time, offset);
  formError.hidden = true;

  if (!range) {
    formError.textContent = "臺灣當天調整時鐘，當地沒有這個時間。請核對出生時間，或用自訂出生地輸入當時的 UTC 時差。";
    formError.hidden = false;
    timeField.focus();
    return;
  }

  const start = eclipticPositions(range.start);
  const end = range.start === range.end ? start : eclipticPositions(range.end);
  const sun = possibleSigns(start.sun, end.sun, .02);
  const moon = possibleSigns(start.moon, end.moon, .04);
  const location = custom ? [get("latitude").valueAsNumber, get("longitude").valueAsNumber] : places[place];
  const canFindRising = Boolean(time && location?.every(Number.isFinite) && range.start === range.end);
  const risingAngle = canFindRising ? ascendant(range.start, ...location) : null;
  const rising = risingAngle === null ? [] : possibleSigns(risingAngle, risingAngle, .05);
  const boundary = boundaryHint(time, range);

  let risingHint = "填入出生時間和出生地點後即可查詢。";
  if (time && range.start !== range.end) risingHint = "這個時間有兩種可能。請自訂出生當時的 UTC 時差。";
  else if (canFindRising && risingAngle === null) risingHint = "這個時間與地點的上升星座無法穩定判定。";
  else if (rising.length > 1) risingHint = "接近星座交界，出生時間與實際座標可能影響結果。";

  renderResults([sun, moon, rising], [boundary, boundary, risingHint]);
  const placeLabel = custom ? "自訂地點" : (place || "臺灣時區");
  get("reading-summary").textContent = date.replaceAll("-", " / ") + (time ? "　" + time : "") + "　·　" + placeLabel;
  get("results-title").focus({preventScroll: true});
  if (matchMedia("(max-width: 880px)").matches) get("results-title").scrollIntoView({block: "start"});
}

placeField.addEventListener("change", updatePlaceFields);
form.addEventListener("input", () => { formError.hidden = true; });
form.addEventListener("submit", event => {
  event.preventDefault();
  showReading();
});
get("load-example").addEventListener("click", () => {
  dateField.value = "2015-05-16";
  timeField.value = "08:30";
  placeField.value = "臺北市";
  updatePlaceFields();
  form.requestSubmit();
});

updatePlaceFields();
renderIdolCatalog();
renderResults([[], [], []], []);
