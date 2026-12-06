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
  presets: {
    superleague: {
      name: "European Super League",
      teams: ["Real Madrid","FC Barcelona","Atlético de Madrid","FC Bayern München","Borussia Dortmund","Leverkusen","Paris SG","Liverpool","Manchester City","Arsenal","Chelsea","Man Utd","Spurs","Newcastle Utd","Aston Villa","Lombardia FC","Milano FC","Juventus","SSC Napoli","OM"]
    }
  }
};
