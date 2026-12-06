// League presets. Team names must match the FC26 database names used by api.msmc.cc
// (e.g. "Nott'm Forest", "Lombardia FC" for Inter, "Latium" for Lazio).
window.FC26_DATA = {
  api: "https://api.msmc.cc/api/fc26",
  databaseLabel: "FC26 database (EA ratings, updated 24 Nov 2025)",
  leagues: {
    epl: {
      name: "Premier League", country: "England", relegate: 3, feeder: "champ",
      teams: ["Arsenal","Aston Villa","AFC Bournemouth","Brentford","Brighton","Burnley","Chelsea","Crystal Palace","Everton","Fulham","Leeds United","Liverpool","Manchester City","Man Utd","Newcastle Utd","Nott'm Forest","Spurs","Sunderland","West Ham","Wolves"]
    },
    champ: {
      name: "EFL Championship", country: "England", relegate: 3, feeder: null, promotesTo: "epl",
      teams: ["Birmingham City","Blackburn Rovers","Bristol City","Charlton Ath","Coventry City","Derby County","Hull City","Ipswich","Leicester City","Middlesbrough","Millwall","Norwich","Oxford United","Portsmouth","Preston","QPR","Sheffield Utd","Sheffield Wed","Southampton","Stoke City","Swansea City","Watford","West Brom","Wrexham"]
    },
    laliga: {
      name: "LALIGA EA SPORTS", country: "Spain", relegate: 3, feeder: null,
      teams: ["Athletic Club","Atlético de Madrid","CA Osasuna","D. Alavés","Elche CF","FC Barcelona","Getafe CF","Girona FC","Levante UD","Celta","RCD Espanyol","RCD Mallorca","Rayo Vallecano","Real Betis","Real Madrid","R. Oviedo","Real Sociedad","Sevilla FC","Valencia CF","Villarreal CF"]
    },
    seriea: {
      name: "Serie A", country: "Italy", relegate: 3, feeder: null,
      teams: ["AS Roma","Bergamo Calcio","Bologna","Cagliari","Como","Cremonese","Fiorentina","Genoa","Hellas Verona","Juventus","Latium","Lecce","Lombardia FC","Milano FC","Parma","Pisa","SSC Napoli","Sassuolo","Torino","Udinese"]
    },
    bundesliga: {
      name: "Bundesliga", country: "Germany", relegate: 2, feeder: null,
      teams: ["1. FC Köln","1. FSV Mainz 05","Borussia Dortmund","FC Augsburg","FC Bayern München","FC St. Pauli","Frankfurt","Hamburger SV","Heidenheim","Leverkusen","M'gladbach","RB Leipzig","SC Freiburg","SV Werder Bremen","TSG Hoffenheim","Union Berlin","VfB Stuttgart","VfL Wolfsburg"]
    },
    ligue1: {
      name: "Ligue 1", country: "France", relegate: 2, feeder: null,
      teams: ["AJ Auxerre","AS Monaco","Angers SCO","FC Lorient","FC Metz","FC Nantes","LOSC Lille","Havre AC","OGC Nice","OL","OM","Paris FC","Paris SG","RC Lens","Stade Brestois 29","Stade Rennais FC","Strasbourg","Toulouse FC"]
    }
  },
  // Extra clubs (beyond the leagues above) that CPU clubs and players can buy from.
  // Players can add more under Squads & settings → Transfer pool.
  poolExtra: ["SL Benfica","Sporting CP","FC Porto","SC Braga","Vitória SC","Ajax","PSV","Feyenoord","AZ","FC Twente","FC Utrecht","Celtic","Rangers","Aberdeen","Hearts","Hibernian","Galatasaray","Fenerbahçe","Beşiktaş","Trabzonspor","Club Brugge","KRC Genk","Al Nassr","Al Hilal","Al Ittihad","Al Ahli","Al Qadsiah","Al Shabab","Al Ettifaq","Al Taawoun","Inter Miami CF","LAFC","LA Galaxy","Columbus Crew","FC Cincinnati","Atlanta United","Sounders FC"],
  // Every man rated at least this is added to the transfer pool, whatever club he's at.
  eliteMin: 75,
  // Nations swept to find them (EA's spellings; a wrong spelling is just skipped).
  nations: ["England","Spain","France","Germany","Brazil","Argentina","Portugal","Italy","Netherlands","Belgium","Croatia","Uruguay","Colombia","Denmark","Norway","Sweden","Switzerland","Austria","Poland","Scotland","Wales","Republic of Ireland","Northern Ireland","Serbia","Czech Republic","Slovakia","Slovenia","Hungary","Ukraine","Turkey","Greece","Romania","Georgia","Albania","Bosnia and Herzegovina","Kosovo","North Macedonia","Montenegro","Iceland","Finland","Russia","Morocco","Algeria","Tunisia","Egypt","Senegal","Côte d'Ivoire","Ghana","Nigeria","Cameroon","Mali","Burkina Faso","Guinea","Gabon","Congo DR","Angola","Cape Verde Islands","Zambia","South Africa","Ecuador","Chile","Paraguay","Peru","Venezuela","Mexico","United States","Canada","Jamaica","Costa Rica","Panama","Honduras","Japan","Korea Republic","Australia","Iran","Saudi Arabia","Uzbekistan","New Zealand","Israel","Armenia","Luxembourg","Suriname","Curaçao","Guinea-Bissau","Equatorial Guinea","Benin","Togo","Mozambique","Zimbabwe","Kenya","Haiti","Bulgaria","Lithuania","Estonia","Latvia","Cyprus","Malta","Belarus","Moldova","Azerbaijan","Kazakhstan","Iraq","Syria","Jordan","Qatar","China PR","Indonesia","Philippines","Gambia","Sierra Leone","Libya","Madagascar","Comoros","Mauritania","Burundi","Central African Republic","Chad","Liberia","Sudan","Tanzania","Uganda","Bolivia","Cuba","Dominican Republic","El Salvador","Guatemala","Trinidad and Tobago","Grenada","Montserrat","Faroe Islands","Andorra","Liechtenstein","Gibraltar","San Marino"],
  presets: {
    superleague: {
      name: "European Super League",
      teams: ["Real Madrid","FC Barcelona","Atlético de Madrid","FC Bayern München","Borussia Dortmund","Leverkusen","Paris SG","Liverpool","Manchester City","Arsenal","Chelsea","Man Utd","Spurs","Newcastle Utd","Aston Villa","Lombardia FC","Milano FC","Juventus","SSC Napoli","OM"]
    }
  }
};
