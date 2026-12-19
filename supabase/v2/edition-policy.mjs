// UI policy only, not an authorization boundary.
export const liteFeatures = Object.freeze(['classes','students','points','leaderboard','seats','attendance','pets','schedule','contact','tasks','quiz','timer','tools','classroom','writing','king','questionBank','experiments']);
export const liteHidden = Object.freeze(['mixed','digitalAssessment','kahoot','advancedAnalytics','starStories','kangxuanEbook','learningBar','questionMaker','eightPlanets','astrology']);
export function featureEnabled(edition, feature) {
 return edition === 'full' || (edition === 'lite' && liteFeatures.includes(feature) && !liteHidden.includes(feature));
}
export const liteExcludedLabels = Object.freeze(['混合式測驗','數位評量','Kahoot','進階成績分析','星空故事館','康軒電子書','學習吧','出題高手','八大行星','星座觀察站']);
