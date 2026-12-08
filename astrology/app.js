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

const zodiacElements = [
  {key: "fire", name: "火象", icon: "🔥", trait: "熱情、主動，喜歡先試試看。", signs: [0, 4, 8]},
  {key: "earth", name: "土象", icon: "🌱", trait: "務實、穩定，重視一步步累積。", signs: [1, 5, 9]},
  {key: "air", name: "風象", icon: "🌬️", trait: "好奇、善於交流，喜歡交換想法。", signs: [2, 6, 10]},
  {key: "water", name: "水象", icon: "💧", trait: "重視感受，容易察覺情緒與氣氛。", signs: [3, 7, 11]}
];
const elementBySign = new Map(zodiacElements.flatMap(element =>
  element.signs.map(sign => [sign, element])
));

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
    description: "出生時，從地球看太陽在黃道上所處的星座區段。傳統占星用它象徵核心自我與目標。",
    hint: "填入西元生日後即可查詢。"
  },
  {
    key: "moon", title: "月亮星座", icon: "☽",
    description: "出生時，從地球看月球在黃道上所處的星座區段。傳統占星用它象徵情緒與安全感。",
    hint: "填入西元生日後即可查詢。"
  },
  {
    key: "rising", title: "上升星座", icon: "↗",
    description: "出生當時、出生地點的東方地平線與黃道交點所在的星座區段。不是當天日出時的太陽星座。傳統占星用它象徵外在表現。",
    hint: "填入出生時間和地點後即可查詢。"
  }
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

function externalLink(text, url) {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = text;
  return link;
}

function portraitImage(key, name) {
  const image = document.createElement("img");
  image.className = "person-photo";
  image.src = "./portraits/" + key + ".webp";
  image.alt = name + "的照片";
  image.width = 300;
  image.height = 360;
  image.loading = "lazy";
  image.decoding = "async";
  return image;
}

function peopleForSign(index) {
  const [idolKey, idolName, group, region, idolBirthday, idolBio] = idolExamples[index];
  const [historyKey, historyName, work, historyBirthday, historyBio] = historyExamples[index];
  return [
    {key: idolKey, name: idolName, role: region + " · " + group, birthday: idolBirthday, bio: idolBio, label: "偶像"},
    {key: historyKey, name: historyName, role: work, birthday: historyBirthday, bio: historyBio, label: "歷史人物"}
  ];
}

function catalogPerson(person) {
  const figure = document.createElement("figure");
  figure.className = "catalog-person";
  const caption = document.createElement("figcaption");
  const label = document.createElement("span");
  label.className = "person-kind";
  label.textContent = person.label;
  const name = externalLink(person.name, person.bio);
  name.className = "person-name";
  const role = document.createElement("p");
  role.textContent = person.role;
  const birthday = document.createElement("time");
  birthday.dateTime = person.birthday;
  birthday.textContent = person.birthday.replaceAll("-", " / ");
  const credit = portraitCredits[person.key];
  const photoCredit = document.createElement("p");
  photoCredit.className = "photo-credit";
  const original = externalLink(credit.author || "原始照片", credit.source);
  const license = credit.licenseUrl ? externalLink(credit.license, credit.licenseUrl) : credit.license;
  photoCredit.append(original, " · ", license);
  caption.append(label, name, role, birthday, photoCredit);
  figure.append(portraitImage(person.key, person.name), caption);
  return figure;
}

function renderPeopleCatalog() {
  const grid = get("people-grid");
  signs.forEach(([symbol, name], index) => {
    const item = document.createElement("li");
    const title = document.createElement("h3");
    title.textContent = symbol + " " + name;
    const pair = document.createElement("div");
    pair.className = "catalog-pair";
    pair.append(...peopleForSign(index).map(catalogPerson));
    item.append(title, pair);
    grid.append(item);
  });
}

function peopleMatch(index) {
  const match = document.createElement("div");
  match.className = "people-match";
  const title = document.createElement("p");
  title.textContent = signs[index][1] + "的代表人物";
  match.append(title);
  for (const person of peopleForSign(index)) {
    const link = externalLink(person.name, person.bio);
    link.className = "match-person";
    const image = portraitImage(person.key, person.name);
    image.alt = "";
    const text = document.createElement("span");
    text.append(person.label, document.createElement("br"), person.name);
    link.replaceChildren(image, text);
    match.append(link);
  }
  return match;
}

function renderElementGuide() {
  const grid = get("element-grid");
  for (const element of zodiacElements) {
    const panel = document.createElement("section");
    panel.id = "element-" + element.key;
    panel.className = "element-panel " + element.key;
    const title = document.createElement("h3");
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = element.icon;
    title.append(icon, " " + element.name);
    const names = document.createElement("p");
    names.className = "element-members";
    names.textContent = element.signs.map(sign => signs[sign][1]).join("、");
    const trait = document.createElement("p");
    trait.className = "element-trait";
    trait.textContent = element.trait;
    panel.append(title, names, trait);
    grid.append(panel);
  }
}

function renderSignChoices(container, options) {
  if (!options.length) {
    const pending = document.createElement("p");
    pending.className = "sign-name";
    pending.textContent = "待查詢";
    container.append(pending);
    return;
  }
  for (const index of options) {
    const element = elementBySign.get(index);
    const row = document.createElement("div");
    row.className = "sign-choice";
    const name = document.createElement("span");
    name.className = "sign-name";
    name.textContent = signs[index][1];
    const badge = document.createElement("a");
    badge.className = "element-badge " + element.key;
    badge.href = "#element-" + element.key;
    badge.textContent = element.name;
    row.append(name, badge);
    container.append(row);
  }
}

function resultCard(category, index, options, hint) {
  const card = document.createElement("article");
  card.className = "result-card " + category.key;
  card.innerHTML = '<h3></h3><p class="sign-meaning"></p><div class="result-symbol" aria-hidden="true"></div><div class="sign-choices"></div><p class="sign-copy"></p>';
  card.querySelector("h3").textContent = category.title;
  card.querySelector(".sign-meaning").textContent = category.description;
  const sign = options.length === 1 ? signs[options[0]] : null;
  card.querySelector(".result-symbol").textContent = sign ? sign[0] + "\uFE0E" : category.icon;
  renderSignChoices(card.querySelector(".sign-choices"), options);
  card.querySelector(".sign-copy").textContent = sign?.[index + 2] ?? hint;
  if (category.key === "sun" && options.length) {
    card.append(...options.map(peopleMatch));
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
renderElementGuide();
renderPeopleCatalog();
renderResults([[], [], []], []);
