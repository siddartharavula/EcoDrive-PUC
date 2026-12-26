// Public listings, not evidence of current state authorisation.
export const listings = [
  {"name":"Pollution Checking Centre RTA","address":"Pillar A1245, Assembly Metro, Public Garden Road","latitude":17.3994999,"longitude":78.4706661,"source":"https://magicpin.in/Hyderabad/Lb-Stadium/Autocare/Pollution-Checking-Centre-Rta/store/1a72871"},
  {"name":"Pollution Check & FASTag","address":"Hitech City–JNTU Road, KPHB, Kukatpally","latitude":17.4770652,"longitude":78.3900223,"source":"https://magicpin.in/Hyderabad/Kphb/Autocare/Rta-Approved-Pollution-Check-Fastag-Available/store/1a72924"},
  {"name":"Vehicle Pollution Check","address":"Beside RTA office, Bikshapathi Nagar, Kondapur","latitude":17.471701,"longitude":78.3649264,"source":"https://magicpin.in/Hyderabad/Kondapur/Autocare/Pollution-Check-Vehicle-%2CFasttag-And-Insurance/store/1a72891"},
  {"name":"Mayuri Pollution Check","address":"IRR Service Road, Adarsh Nagar Colony, Nagole","latitude":17.3674044,"longitude":78.5573658,"source":"https://magicpin.in/Hyderabad/Snehapuri-Colony/Fuel-Station/Pollution-Check-Rta-%28Mayuri%29/store/1623c67"},
  {"name":"Vehicle Pollution Testing Center","address":"Sirinagar Colony, LB Nagar","latitude":17.3526897,"longitude":78.5461603,"source":"https://magicpin.in/Hyderabad/Rangareddy-District-Court/Autocare/Vehicle-Pollution-Testing-Center/store/1a72852"},
  {"name":"Tirumala Pollution Testing Station","address":"Metro pillar A1463, Anand Nagar Colony, Malakpet","latitude":17.3723981,"longitude":78.5070006,"source":"https://magicpin.in/Hyderabad/Next-Galleria-Mall/Autocare/Tirumala-Pollution-Testing-Station-Malakpet-Hyderabad/store/1a7361b"},
  {"name":"RTA Pollution Check Up","address":"ORR Service Road, Lanco Hills Link Road, Manikonda","latitude":17.408019,"longitude":78.366434,"source":"https://magicpin.in/Hyderabad/Manikonda/Autocare/Rta-Pollution-Check-Up/store/1a72892"}
];

export function distance(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((a.latitude-b.latitude)*rad/2)**2 +
    Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((a.longitude-b.longitude)*rad/2)**2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1,h)));
}
