// ════════════════════════════════════════
// BERUFE FINDEN
// Eine Suche für alle Felder: Startseite, Bewertungsformular, Vergleich
// und Stellenanzeigen im Arbeitgeberbereich.
//
// Unsere Tabelle schreibt Berufe amtlich: „Erzieher/in“, „Kaufmann/-frau -
// Einzelhandel“, „Medizinische/r Fachangestellte/r“. So tippt das niemand.
// Früher wurde der getippte Text wörtlich gesucht – „Erzieherin“,
// „Bankkauffrau“, „LKW-Fahrer“ oder „Fachkraft für Lagerlogistik“ fanden
// deshalb nichts, obwohl der Beruf da ist.
//
// Jetzt entstehen aus einer Eingabe mehrere Suchmuster:
//   1. wörtlich
//   2. Grundform: weibliche Formen, (m/w/d), „für“, „im“ … fallen weg
//   3. Umgangssprache aus der Liste SYNONYME („Putzfrau“, „Trucker“)
//   4. zerlegte Zusammensetzungen („Bauingenieur“ → „Ingenieur/in - Bau“)
//   5. nur wenn 1–4 nichts finden: Wörter mit Bindestrich („Lohnbuchhalter“
//      → „Lohn- und Gehaltsbuchhalter/in“)
// Ein Muster besteht aus Teilen, die alle im Namen vorkommen müssen.
// ════════════════════════════════════════
window.berufsuche = (() => {

  // Wörter, die für die Suche nichts bedeuten
  const FUELLWOERTER = new Set(['für', 'im', 'in', 'der', 'die', 'das', 'des', 'dem', 'den', 'und', 'am', 'an',
    'auf', 'bei', 'von', 'vom', 'mit', 'zum', 'zur', 'als', 'ein', 'eine', 'azubi', 'auszubildend', 'auszubildende',
    'auszubildender', 'ausbildung', 'lehrling', 'gelernt', 'gelernte', 'gelernter', 'staatlich', 'geprüft', 'geprüfte',
    'geprüfter', 'anerkannt', 'anerkannte', 'anerkannter', 'examiniert', 'examinierte', 'examinierter',
    'mitarbeiter', 'mitarbeiterin']);

  // Umgangssprache → amtliche Bezeichnung. Einfach erweiterbar:
  // links klein und ohne Bindestrich, rechts die Ziele in der Reihenfolge,
  // in der sie erscheinen sollen. „+“ trennt Teile, die beide vorkommen müssen.
  // Weibliche Formen braucht es links nicht („kellnerin“ findet „kellner“).
  const gruppe = (woerter, ziele) => Object.fromEntries(woerter.split(',').map(w => [w.trim(), ziele]));
  const SYNONYME = {
    // Fahrzeuge und Verkehr
    ...gruppe('kfz, kfzler, kfz mechatroniker, kfz mechaniker, kfz schlosser, kfz techniker, kfz elektriker, automechaniker, autoschlosser, automechatroniker, autoschrauber, schrauber, kraftfahrzeugmechaniker', ['kraftfahrzeugmechatroniker']),
    ...gruppe('kfz meister, automeister', ['kraftfahrzeug+meister']),
    ...gruppe('autolackierer, lackierer', ['fahrzeuglackierer']),
    ...gruppe('karosseriebauer', ['karosserie- und fahrzeugbau']),
    ...gruppe('autoverkäufer, autohändler', ['automobilkaufmann']),
    ...gruppe('lkw, lkw fahrer, lkwfahrer, trucker, kraftfahrer, fernfahrer, busfahrer, bus fahrer, fahrer', ['berufskraftfahrer', 'fahrer+personenbeförderung', 'servicefahrer']),
    ...gruppe('paketbote, paketzusteller, paketfahrer, zusteller, postbote, briefträger, briefzusteller, kurier, kurierfahrer, lieferfahrer, auslieferungsfahrer, bote', ['fachkraft+kurier', 'helfer+kurier', 'servicefahrer', 'fahrradkurier']),
    ...gruppe('lokführer, lokomotivführer, triebfahrzeugführer, zugführer', ['lokführer']),
    ...gruppe('zugbegleiter, schaffner', ['kaufmann+verkehrsservice']),
    ...gruppe('straßenbahnfahrer, tramfahrer', ['fachkraft+fahrbetrieb', 'fahrer+personenbeförderung']),
    ...gruppe('zweiradmechaniker, fahrradmechaniker, fahrradmonteur, fahrradtechniker', ['zweiradmechatroniker']),
    ...gruppe('motorradmechaniker', ['zweiradmechatroniker+motorrad', 'kraftfahrzeugmechatroniker+motorrad']),
    ...gruppe('flugzeugmechaniker, flugzeugbauer', ['fluggerätmechaniker']),
    ...gruppe('matrose, seemann', ['schiffsmechaniker', 'binnenschiffer']),
    ...gruppe('stewardess, steward', ['flugbegleiter']),
    ...gruppe('reifenmonteur, reifenmechaniker, reifenmechatroniker', ['mechaniker+reifen']),
    ...gruppe('landmaschinenmechaniker, landmaschinentechniker, landmaschinenschlosser, baumaschinenmechaniker, baumaschinentechniker', ['land- und baumaschinenmechatroniker']),
    ...gruppe('fahrzeugaufbereiter, autoaufbereiter, autopfleger, autowäscher', ['fahrzeugpfleger', 'fachkraft+fahrzeugaufbereitung']),
    ...gruppe('tüv prüfer, tüv ingenieur, prüfingenieur, kfz prüfer', ['kraftfahrzeugsachverständig']),
    // Lager und Logistik
    ...gruppe('lagerist, lagerarbeiter, lagermitarbeiter, lagerhelfer, lagerfachkraft, lagerlogistiker, lager, kommissionierer, staplerfahrer, gabelstaplerfahrer, packer, verpacker, logistik, versand, versandmitarbeiter, versandhelfer', ['fachkraft+lagerlogistik', 'fachlagerist', 'helfer+lager']),
    ...gruppe('umzugshelfer, möbelpacker', ['fachkraft+umzugsservice', 'helfer+lager']),
    ...gruppe('spediteur, speditionskaufmann, logistiker', ['kaufmann+spedition', 'fachkraft+lagerlogistik']),
    // IT
    ...gruppe('it, itler, informatiker, edv', ['fachinformatiker', 'informatiker', 'it-system']),
    ...gruppe('programmierer, entwickler, software entwickler, anwendungsentwickler, webentwickler, app entwickler, softwareingenieur, developer, software developer, web developer, frontend developer, backend developer', ['softwareentwickler', 'fachinformatiker+anwendungsentwicklung']),
    ...gruppe('admin, administrator, systemadministrator, it administrator, it admin, netzwerkadministrator, netzwerktechniker, it support, it supporter, it techniker, systemintegrator', ['fachinformatiker+systemintegration', 'it-system']),
    ...gruppe('it berater, it consultant, sap berater, sap consultant', ['it-beratung', 'fachinformatiker', 'consultant']),
    ...gruppe('informatikkaufmann', ['kaufmann+it-system']),
    // Büro und Verwaltung
    ...gruppe('sekretär, büroangestellt, bürokraft, bürofachkraft, bürohilfe, bürokaufmann, büromitarbeiter, büroassistent, büro, sachbearbeiter, kaufmännisch angestellt, teamassistent, office manager, schulsekretär', ['kaufmann+büromanagement', 'helfer+büro']),
    ...gruppe('vorstandsassistent, vorstandsassistenz, direktionsassistent, direktionsassistenz, geschäftsführungsassistent, geschäftsführungsassistenz, geschäftsleitungsassistent, geschäftsleitungsassistenz, assistent geschäftsleiter, assistenz geschäftsleiter, assistent geschäftsführung, assistenz geschäftsführung, chefsekretär', ['sekretär/in', 'managementassistent', 'kaufmann+büromanagement']),
    ...gruppe('personalleiter, hr leiter', ['leiter/in - personal', 'personalreferent']),
    ...gruppe('buchhaltung, kreditorenbuchhalter, debitorenbuchhalter, sachbearbeiter buchhaltung', ['buchhalter/in', 'finanzbuchhalter', 'kontokorrentbuchhalter']),
    ...gruppe('standesbeamt', ['verwaltungsfachangestellt', 'beamt+verwaltung']),
    ...gruppe('immobilienverwalter, hausverwalter', ['objektverwalter', 'immobilienkaufmann']),
    ...gruppe('verwaltungsangestellt', ['verwaltungsfachangestellt']),
    ...gruppe('personaler, hr, hr manager, personalmanager, recruiter', ['personalreferent', 'personalsachbearbeiter', 'personalberater']),
    ...gruppe('empfangsdame, rezeptionist, rezeption', ['empfang']),
    ...gruppe('callcenter, call center, call center agent, callcenter mitarbeiter, kundenservice, kundenbetreuer, telefonist', ['callcenteragent', 'dialogmarketing']),
    ...gruppe('lohnbuchhalter', ['lohn-+buchhalter']),
    // Gesundheit und Pflege
    ...gruppe('pflegefachkraft, pflegekraft, krankenschwester, krankenpfleger, pfleger, pflege, gesundheits krankenpfleger, pflegefachmann', ['pflegefachmann', 'pflegehelfer']),
    ...gruppe('altenpfleger, altenpflege', ['pflegefachmann', 'altenpflegehelfer', 'helfer+altenpflege']),
    ...gruppe('intensivpfleger, intensivschwester', ['fachkrankenpfleger+intensivpflege', 'pflegefachmann']),
    ...gruppe('op schwester, op pfleger', ['operationstechnisch', 'pflegefachmann']),
    ...gruppe('kinderkrankenschwester, kinderkrankenpfleger', ['pflegefachmann', 'fachkinderkrankenpfleger']),
    ...gruppe('pflegehelfer, pflegeassistent, pflegehilfskraft, schwesternhelfer', ['gesundheits- und krankenpflegehelfer', 'altenpflegehelfer', 'helfer+altenpflege', 'pflegeassistent']),
    ...gruppe('arzthelfer, sprechstundenhilfe, mfa', ['medizinische/r fachangestellt']),
    ...gruppe('zahnarzthelfer, zfa', ['zahnmedizinische/r fachangestellt']),
    ...gruppe('tierarzthelfer, tfa', ['tiermedizinische/r fachangestellt']),
    ...gruppe('apothekenhelfer, pka', ['pharmazeutisch-kaufmännisch']),
    ...gruppe('pta', ['pharmazeutisch-technisch']),
    ...gruppe('mta, mtla, mtra, medizinisch technisch assistent, röntgenassistent, radiologieassistent', ['medizinisch+technolog']),
    ...gruppe('ota', ['operationstechnisch']),
    ...gruppe('ata', ['anästhesietechnisch']),
    ...gruppe('sanitäter, rettungsassistent', ['notfallsanitäter', 'rettungssanitäter']),
    ...gruppe('physio, krankengymnast', ['physiotherapeut']),
    ...gruppe('hörgeräteakustiker', ['hörakustiker']),
    ...gruppe('optiker', ['augenoptiker']),
    ...gruppe('fußpfleger', ['podolog', 'kosmetiker']),
    ...gruppe('chirurg', ['facharzt+chirurgie']),
    ...gruppe('frauenarzt, gynäkologe', ['facharzt+frauenheilkunde']),
    ...gruppe('augenarzt', ['facharzt+augenheilkunde']),
    ...gruppe('hautarzt, dermatologe', ['facharzt+haut-']),
    ...gruppe('hno arzt', ['facharzt+hals-nasen']),
    ...gruppe('orthopäde', ['facharzt+orthopädie']),
    ...gruppe('internist', ['facharzt+innere medizin']),
    ...gruppe('kardiologe', ['facharzt+kardiologie']),
    ...gruppe('neurologe', ['facharzt+neurologie']),
    ...gruppe('radiologe', ['facharzt+radiologie']),
    ...gruppe('urologe', ['facharzt+urologie']),
    ...gruppe('psychiater', ['facharzt+psychiatrie']),
    ...gruppe('anästhesist, narkosearzt', ['facharzt+anästhesiologie']),
    ...gruppe('betriebsarzt', ['facharzt+arbeitsmedizin']),
    ...gruppe('kieferorthopäde', ['fachzahnarzt', 'zahnarzt/-ärztin']),
    ...gruppe('24 stunden pflege, 24h pflege', ['betreuungskraft', 'helfer+altenpflege', 'pflegefachmann']),
    ...gruppe('hospizhelfer, hospizbegleiter, sterbebegleiter', ['fachkrankenpfleger+hospiz', 'fachaltenpfleger+hospiz', 'alltagsbegleiter']),
    ...gruppe('assistenzarzt, oberarzt', ['arzt/ärztin', 'facharzt']),
    ...gruppe('medizinproduktberater', ['pharmareferent', 'außendienstmitarbeiter']),
    ...gruppe('doktor, mediziner', ['arzt']),
    // Handwerk, Bau und Produktion
    ...gruppe('elektriker, elektro, elektroinstallateur, elektrofachkraft', ['elektroniker']),
    ...gruppe('elektromeister, elektrikermeister', ['elektrotechnikermeister']),
    ...gruppe('elektrotechniker', ['elektroniker', 'techniker+elektrotechnik']),
    ...gruppe('installateur, klempner, heizungsbauer, sanitär, shk, sanitärinstallateur, heizungsinstallateur, heizungsmonteur, gas wasser installateur, anlagenmechaniker shk, shk anlagenmechaniker, shk installateur, shk monteur, shk mechaniker, shk techniker, shk handwerker', ['anlagenmechaniker+sanitär', 'klempner']),
    ...gruppe('spengler, flaschner', ['klempner', 'karosserie- und fahrzeugbau']),
    ...gruppe('kältetechniker, kälteanlagenbauer, kältemechaniker, kältemonteur, klimatechniker, klimamonteur, kälte klimatechniker', ['mechatroniker+kältetechnik', 'techniker+kältetechnik']),
    ...gruppe('solarteur, solartechniker, solarinstallateur, photovoltaikmonteur, photovoltaiktechniker, photovoltaik monteur, pv monteur', ['solarmonteur', 'elektroniker+energie- und gebäudetechnik']),
    ...gruppe('schreiner', ['tischler']),
    ...gruppe('zimmermann', ['zimmerer']),
    ...gruppe('schlosser, bauschlosser, metaller, metallarbeiter', ['metallbauer', 'konstruktionsmechaniker', 'industriemechaniker']),
    ...gruppe('maschinenschlosser', ['industriemechaniker']),
    ...gruppe('maschinenbauer', ['industriemechaniker', 'konstruktionsmechaniker', 'ingenieur+maschinenbau']),
    ...gruppe('maschinenbautechniker', ['techniker+maschinentechnik']),
    ...gruppe('produktionsleiter, fertigungsleiter', ['betriebsleiter+technisch', 'produktionsleiter']),
    ...gruppe('qualitätsprüfer, qualitätssicherer, qualitätssicherung', ['qualitätskontrolleur', 'fachkraft+qualitätssicherung', 'qualitätsfachmann']),
    ...gruppe('mechaniker', ['industriemechaniker', 'kraftfahrzeugmechatroniker']),
    ...gruppe('dreher, fräser, zerspaner, cnc, cnc dreher, cnc fräser', ['zerspanungsmechaniker', 'cnc-fachkraft']),
    ...gruppe('werkzeugmacher', ['werkzeugmechaniker']),
    ...gruppe('maschinenführer, maschinenbediener, anlagenführer, anlagenbediener', ['maschinen- und anlagenführer']),
    ...gruppe('produktionshelfer, produktionsmitarbeiter, produktionsarbeiter, fabrikarbeiter, fließbandarbeiter, montagehelfer, arbeiter, hilfsarbeiter, hilfskraft, produktion, montage', ['maschinen- und anlagenführer', 'helfer/in -']),
    ...gruppe('fliesenleger, plattenleger', ['fliesen-']),
    ...gruppe('anstreicher', ['maler/in und lackierer']),
    ...gruppe('gipser, verputzer', ['stuckateur']),
    ...gruppe('fensterbauer, fenstermonteur', ['glaser+fenster', 'tischler']),
    ...gruppe('rollladenbauer, rolladenbauer', ['rollladen']),
    ...gruppe('trockenbauer', ['trockenbau']),
    ...gruppe('fassadenbauer', ['fassadenmonteur']),
    ...gruppe('tiefbauer', ['tiefbaufacharbeiter', 'straßenbauer', 'spezialtiefbauer']),
    ...gruppe('statiker, tragwerksplaner', ['ingenieur/in - bau']),
    ...gruppe('schuster, schuhmacher', ['maßschuhmacher', 'schuhmacher']),
    ...gruppe('töpfer', ['keramiker/in']),
    ...gruppe('bauarbeiter, bauhelfer', ['helfer+hochbau', 'helfer+tiefbau', 'hochbaufacharbeiter', 'tiefbaufacharbeiter']),
    ...gruppe('baggerfahrer', ['baugeräteführer']),
    ...gruppe('kranfahrer', ['kranführer']),
    ...gruppe('landschaftsgärtner, galabauer, landschaftsbauer, garten landschaftsbauer', ['gärtner+landschaftsbau']),
    ...gruppe('haustechniker, facility manager, hauswart', ['hausmeister', 'hauswart']),
    ...gruppe('putzmann, putzkraft, putzhilfe, reinigungskraft, reinigungsfachkraft, reinigungsmitarbeiter, raumpfleger, gebäudereiniger, reinigung, fensterputzer, glasreiniger', ['gebäudereiniger', 'helfer+reinigung']),
    ...gruppe('müllmann, müllwerker, müllfahrer', ['kreislauf- und abfallwirtschaft', 'helfer+entsorgung']),
    ...gruppe('technisch zeichner', ['technisch+produktdesigner', 'technisch+systemplaner', 'bauzeichner']),
    ...gruppe('cad zeichner, cad konstrukteur', ['cad-fachkraft', 'konstruktionszeichner', 'technisch+produktdesigner']),
    ...gruppe('drucker', ['medientechnolog+druck']),
    // Handel und Gastronomie
    ...gruppe('verkäufer, einzelhändler, verkauf', ['verkäufer/in', 'kaufmann+einzelhandel', 'helfer+verkauf']),
    ...gruppe('bäckereiverkäufer, bäckereifachverkäufer', ['fachverkäufer+bäckerei']),
    ...gruppe('metzgereiverkäufer, fleischereifachverkäufer, fleischereiverkäufer', ['fachverkäufer+fleischerei']),
    ...gruppe('metzger, schlachter', ['fleischer']),
    ...gruppe('regalauffüller, warenverräumer', ['helfer+verkauf']),
    ...gruppe('marktleiter, store manager, storemanager, shop manager, storeleiter', ['filialleiter']),
    ...gruppe('möbelverkäufer, küchenverkäufer', ['einrichtungsfachberater', 'kaufmann+einzelhandel', 'verkäufer/in']),
    ...gruppe('dönerverkäufer, eisverkäufer', ['imbissverkäufer']),
    ...gruppe('dekorateur, schaufenstergestalter, schauwerbegestalter, visual merchandiser', ['gestalter+visuelles marketing']),
    ...gruppe('teamleiter, schichtleiter, abteilungsleiter, gruppenleiter', ['gruppen-, teamleiter']),
    ...gruppe('küchenhilfe, küchenhelfer, küchenkraft, spülkraft, spüler, tellerwäscher', ['helfer+küche', 'fachkraft+küche']),
    ...gruppe('kellner, servicekraft, bedienung, restaurantfachmann, service, gastronomie, gastro', ['fachmann+restaurants', 'fachkraft+gastronomie']),
    ...gruppe('pizzabäcker', ['koch/köchin', 'helfer+küche']),
    ...gruppe('restaurantleiter, gastronomieleiter', ['leiter+gastronomiebetrieb', 'restaurantmeister']),
    ...gruppe('käser', ['milchtechnolog']),
    ...gruppe('lebensmitteltechniker', ['fachkraft+lebensmitteltechnik', 'techniker+lebensmitteltechnik']),
    ...gruppe('fitnesscoach, personal trainer, trainer', ['fitnesstrainer']),
    ...gruppe('fachkraft gastgewerbe', ['fachkraft+gastronomie', 'helfer+gastgewerbe']),
    ...gruppe('barista, thekenkraft, tresenkraft', ['barmixer', 'fachkraft+gastronomie']),
    ...gruppe('systemgastronom', ['fachmann+systemgastronomie']),
    ...gruppe('zimmermädchen, housekeeping, roomboy', ['helfer+hotel', 'hotelfachmann']),
    ...gruppe('eventmanager, event manager', ['event-manager', 'veranstaltungskaufmann']),
    ...gruppe('veranstaltungstechniker', ['fachkraft+veranstaltungstechnik']),
    ...gruppe('bademeister, schwimmmeister, rettungsschwimmer', ['fachangestellt+bäderbetriebe', 'badewärter']),
    ...gruppe('bestatter', ['bestattungsfachkraft', 'bestatter/in']),
    ...gruppe('frisör, frisöse, friseuse', ['friseur']),
    ...gruppe('dj, discjockey', ['diskjockey']),
    ...gruppe('haushälter, haushaltshilfe, haushaltshelfer', ['helfer+hauswirtschaft', 'hauswirtschafter']),
    // Soziales und Bildung
    ...gruppe('kindergärtner, kita, kindergarten', ['erzieher', 'kinderpfleger']),
    ...gruppe('kitaleiter, kita leiter', ['kindergartenleiter']),
    ...gruppe('tagesmutter, tagesvater, babysitter, nanny', ['kinderbetreuer', 'kinderpfleger']),
    ...gruppe('integrationshelfer, inklusionshelfer, schulassistent', ['schulbegleiter']),
    ...gruppe('betreuer, betreuungsassistent, seniorenbetreuer, betreuungskraft', ['alltagsbegleiter']),
    ...gruppe('streetworker, schulsozialarbeiter, familienhelfer', ['sozialarbeiter']),
    ...gruppe('au pair', ['kinderbetreuer', 'helfer+hauswirtschaft']),
    ...gruppe('referendar, lehramtsanwärter', ['lehrer+grundschulen', 'lehrer+gymnasien', 'lehrer+sekundarstufe']),
    ...gruppe('musiklehrer', ['musikpädagog']),
    ...gruppe('realschullehrer, hauptschullehrer, mittelschullehrer, gesamtschullehrer', ['lehrer+sekundarstufe']),
    ...gruppe('jugendbetreuer, jugendarbeiter', ['jugendpfleger', 'erzieher+jugend', 'sozialarbeiter']),
    ...gruppe('gymnasiallehrer', ['lehrer+gymnasien']),
    ...gruppe('berufsschullehrer', ['lehrer+berufliche']),
    ...gruppe('sonderschullehrer, sonderpädagoge, förderschullehrer', ['lehrer+förderschulen']),
    ...gruppe('lehrkraft', ['lehrer/in -']),
    // Sicherheit und Staat
    ...gruppe('polizist, polizeibeamt, polizei', ['polizeivollzugsbeamt']),
    ...gruppe('feuerwehrmann', ['beamt+feuerwehr', 'werkfeuerwehr']),
    ...gruppe('bundeswehr', ['soldat', 'offizier']),
    ...gruppe('wachmann, security, security mitarbeiter, sicherheitsmann, sicherheitskraft, sicherheitsdienst, türsteher', ['sicherheitsmitarbeiter', 'fachkraft+schutz und sicherheit', 'schutz- und sicherheitskraft']),
    ...gruppe('gefängniswärter, justizvollzugsbeamt, jva beamt', ['beamt+justizvollzug']),
    ...gruppe('finanzbeamt, steuerbeamt, finanzamt', ['beamt+steuerverwaltung', 'finanzwirt']),
    ...gruppe('bibliothekar', ['fachangestellt+bibliothek', 'beamt+bibliothek']),
    ...gruppe('zöllner, zollbeamt, zoll', ['beamt+zoll']),
    ...gruppe('anwalt, jurist', ['rechtsanwalt']),
    ...gruppe('rechtsanwaltsgehilf, refa', ['rechtsanwaltsfachangestellt']),
    // Wirtschaft und Medien
    ...gruppe('banker, bankangestellt', ['bankkaufmann']),
    ...gruppe('makler', ['immobilienmakler', 'versicherungsmakler', 'finanzmakler']),
    ...gruppe('versicherungsfachwirt, fachwirt versicherungen, fachwirt versicherungen finanzen', ['bachelor professional - versicherungen']),
    ...gruppe('bankberater', ['kundenberater/in (bank', 'bankkaufmann']),
    ...gruppe('finanzberater, vermögensberater', ['anlageberater', 'kaufmann+finanzanlagen', 'bankkaufmann']),
    ...gruppe('versicherungsvertreter, versicherungskaufmann, versicherungsfachmann', ['kaufmann+versicherungen', 'versicherungsmakler', 'generalagent', 'fachmann+versicherungsvermittlung']),
    ...gruppe('schadenregulierer, schadenaußenregulierer, schadenmanager, schadensachbearbeiter, schadenbearbeiter', ['schadensregulierer', 'versicherungssachbearbeiter']),
    ...gruppe('kfz gutachter, kfz sachverständig, schadengutachter, schadensachverständig', ['kraftfahrzeugsachverständig', 'schadensregulierer']),
    ...gruppe('gutachter, sachverständig', ['kraftfahrzeugsachverständig', 'bausachverständig', 'immobiliensachverständig']),
    ...gruppe('versicherung, versicherungsangestellt', ['versicherungssachbearbeiter', 'kaufmann+versicherungen', 'versicherungsmakler', 'außendienstmitarbeiter']),
    ...gruppe('vertriebler, vertrieb, vertriebsmitarbeiter, vertriebsmanager, sales manager, außendienst, außendienstler', ['außendienstmitarbeiter', 'vertriebsberater', 'vertriebsassistent']),
    ...gruppe('verkäufer außendienst', ['außendienstmitarbeiter']),
    ...gruppe('vertriebsleiter, sales director', ['leiter/in - vertrieb']),
    ...gruppe('innendienst, vertriebsinnendienst', ['vertriebsassistent', 'industriekaufmann', 'innendienstleiter']),
    ...gruppe('key account manager', ['account-manager']),
    ...gruppe('projektmanager', ['projektleiter']),
    ...gruppe('marketing, marketingmanager, marketing manager', ['kaufmann+marketingkommunikation', 'onlinemarketing-manager', 'leiter+marketing', 'marketing']),
    ...gruppe('social media, social media manager, content creator', ['social-media-manager']),
    ...gruppe('berater, consultant', ['unternehmensberater', 'consultant']),
    ...gruppe('reiseverkehrskaufmann, reisebürokaufmann', ['tourismuskaufmann']),
    ...gruppe('grafiker, grafikdesigner, grafik designer', ['designer+grafik', 'mediengestalter/in digital']),
    ...gruppe('cutter, video editor, videoeditor', ['mediengestalter/in - bild und ton']),
    ...gruppe('tontechniker', ['tonmeister', 'mediengestalter/in - bild und ton', 'fachkraft+veranstaltungstechnik']),
    ...gruppe('texter', ['redakteur']),
    // Natur
    ...gruppe('bauer', ['landwirt/in']),
    ...gruppe('förster', ['forst']),
    ...gruppe('zoowärter, tierwärter', ['tierpfleger+zoo', 'tierpfleger']),
    ...gruppe('hundetrainer', ['hundeführer', 'tierpfleger'])
  };

  // Zusammensetzungen, die unsere Tabelle auseinanderschreibt
  const ZERLEGEN = [
    [/^(.{3,}?)s?kaufmann$/, 'kaufmann'],
    [/^(.{3,}?)s?ingenieur$/, 'ingenieur'],
    [/^(.{4,}?)lehrer$/, 'lehrer'],
    [/^(.{4,}?)s?beamt$/, 'beamt'],
    [/^(.{4,}?)fachverkäufer$/, 'fachverkäufer'],
    [/^(.{4,}?)s?fachwirt$/, 'fachwirt'],
    [/^(.{3,}?)[ns]?helfer$/, 'helfer']
  ];

  // Bei gleichem Rang stehen diese Berufe oben, in dieser Reihenfolge. Sonst
  // käme bei „Elektroniker“ zuerst „Prüffeld“, nur weil der Name kürzer ist.
  const HAEUFIG = new Map([
    'elektroniker/in - energie- und gebäudetechnik', 'elektroniker/in - betriebstechnik',
    'kaufmann/-frau - büromanagement', 'kaufmann/-frau - einzelhandel', 'industriekaufmann/-frau',
    'kaufmann/-frau - groß- und außenhandelsmanagement (großhandel)',
    'kraftfahrzeugmechatroniker/in - personenkraftwagentechnik',
    'fachinformatiker/in - systemintegration', 'fachinformatiker/in - anwendungsentwicklung',
    'pflegefachmann/-frau (ausbildung)', 'gesundheits- und krankenpflegehelfer/in', 'altenpflegehelfer/in',
    'anlagenmechaniker/in - sanitär-, heizungs- und klimatechnik', 'metallbauer/in - konstruktionstechnik',
    'maler/in und lackierer/in - gestaltung und instandhaltung', 'gärtner/in - garten- und landschaftsbau',
    'lehrer/in - grundschulen', 'lehrer/in - gymnasien', 'fachkraft - lagerlogistik', 'gebäudereiniger/in',
    'polizeivollzugsbeamter/-beamtin (mittlerer nichttechnischer dienst)', 'helfer/in - küche', 'helfer/in - reinigung',
    'fachverkäufer/in - lebensmittelhandwerk (bäckerei)', 'fachverkäufer/in - lebensmittelhandwerk (fleischerei)',
    'sozialversicherungsfachangestellte/r - allgemeine krankenversicherung',
    'verwaltungsfachangestellte/r - kommunalverwaltung', 'ingenieur/in - bau', 'ingenieur/in - maschinenbau',
    'maschinen- und anlagenführer/in - metall-, kunststofftechnik', 'kundenberater/in (bank, sparkasse)',
    'mediengestalter/in digital und print - digitalmedien', 'mediengestalter/in digital und print - printmedien',
    'bankkaufmann/-frau', 'immobilienkaufmann/-frau', 'hotelfachmann/-frau', 'medizinische/r fachangestellte/r',
    'mechatroniker/in', 'industriemechaniker/in', 'verkäufer/in', 'erzieher/in', 'friseur/in', 'koch/köchin'
  ].map((n, i) => [n, i]));
  const haeufigkeit = n => HAEUFIG.has(n) ? HAEUFIG.get(n)
    : /\(mittlerer/.test(n) ? 500 : /\(gehobener/.test(n) ? 501 : 999;

  const regexSicher = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // „Erzieher*in (m/w/d)“ → „erzieher“, „LKW-Fahrer“ → „lkw fahrer“
  function normal(text) {
    return String(text || '').toLowerCase()
      .replace(/(schwei|stra|gro|fu|gie|schlie)ss|(au)ss(?=en)/g, '$1$2ß')   // „Schweisser“, „Aussendienst“
      .replace(/\(\s*(?:[mwfdxi*]\s*[\/|,]?\s*)+\)/g, ' ')
      .replace(/[*:_\/]\s*-?(?:innen|in|frau|r|n)(?![a-zäöüß])/g, ' ')
      .replace(/[^a-z0-9äöüß+]+/g, ' ')
      .trim();
  }

  // Weibliche und gebeugte Formen auf die Form bringen, die in jedem
  // amtlichen Namen steckt: „kauffrau“ → „kaufmann“, „lehrerin“ → „lehrer“,
  // „medizinische“ → „medizinisch“ (passt auf „Medizinische/r“)
  function grundform(wort) {
    let w = wort
      .replace(/ärztin(nen)?$/, 'arzt').replace(/köchin(nen)?$/, 'koch')
      .replace(/anwältin(nen)?$/, 'anwalt').replace(/bäuerin(nen)?$/, 'bauer')
      .replace(/(.{3,})frau(en)?$/, '$1mann')
      .replace(/leitung$/, 'leiter')            // Pflegedienstleitung
      .replace(/nicker(in)?$/, 'niker')         // häufiger Tippfehler: Elektronicker
      .replace(/(angestellt|beamt|beauftragt|sachverständig|gehilf|isch)(e|er|en|es|in|innen)$/, '$1');
    if (/(og|äd)in(nen)?$/.test(w)) return w.replace(/in(nen)?$/, 'e');   // Pädagogin, Logopädin
    if (!/(medizin|latein|termin|verein|benzin|disziplin|magazin|stein|wein)$/.test(w))
      w = w.replace(/^(.{4,})in(nen)?$/, '$1');
    return w;
  }

  // Aus einer Eingabe Suchmuster bauen: [{ teile: [...], malus }]
  function muster(eingabe) {
    const roh = String(eingabe || '').toLowerCase().trim().replace(/\s+/g, ' ');
    const norm = normal(eingabe);
    const woerter = norm.split(' ').filter(w => w && !FUELLWOERTER.has(w));
    const grund = woerter.map(grundform);

    const liste = [], gesehen = new Set();
    const dazu = (teile, malus) => {
      const t = teile.map(x => x.trim()).filter(Boolean);
      const schluessel = t.join('+');
      if (!schluessel || gesehen.has(schluessel)) return;
      gesehen.add(schluessel);
      liste.push({ teile: t, malus });
    };

    // Umgangssprache: ganze Eingabe, sonst Einträge, die so anfangen
    const formen = [norm, woerter.join(' '), grund.join(' ')];
    const direkt = formen.map(f => SYNONYME[f]).find(Boolean);

    // Bei Kürzeln („IT“, „HR“) zählt die Wortliste mehr als der Buchstabenvergleich
    dazu([roh], direkt && roh.length <= 3 ? 0.6 : 0);
    if (woerter.length) dazu(woerter, 0.05);
    if (grund.length) dazu(grund, 0.1);
    if (direkt) {
      direkt.forEach((ziel, i) => dazu(ziel.split('+'), 0.2 + i * 0.1));
    } else {
      if (norm.length >= 4) {
        Object.keys(SYNONYME).filter(k => k.startsWith(norm)).slice(0, 2)
          .forEach(k => dazu(SYNONYME[k][0].split('+'), 0.5));
      }
      // „Java Entwickler“, „PHP Developer“: Die Sprache steht in keinem Namen
      if (grund.length > 1 && /^(entwickler|developer|programmierer)$/.test(grund[grund.length - 1]))
        dazu(['softwareentwickler'], 0.5);
      // „KFZ Meister“, „LKW Mechaniker“: einzelne Kürzel ersetzen
      if (grund.length > 1 && grund.includes('kfz'))
        dazu(grund.map(w => w === 'kfz' ? 'kraftfahrzeug' : w), 0.3);
    }

    // Zusammensetzungen zerlegen
    const davor = grund.slice(0, -1), letztes = grund[grund.length - 1] || '';
    for (const [regel, kopf] of ZERLEGEN) {
      const t = letztes.match(regel);
      if (t) { dazu([kopf, ...davor, t[1]], 0.4); break; }
    }
    return liste.slice(0, 7);
  }

  // Amtliche Namen ziehen Wörter gern zusammen: „Kunststoff- und Kautschuk-
  // technologe“, „Event-Manager“. Wer „Kunststofftechnologe“ oder „Eventmanager“
  // tippt, findet das nicht. Deshalb das letzte Wort an jeder Stelle einmal
  // trennen: „kunststoff-“ und „technologe“ müssen beide im Namen stehen.
  function getrennt(eingabe) {
    const woerter = normal(eingabe).split(' ').filter(w => w && !FUELLWOERTER.has(w)).map(grundform);
    const wort = woerter.pop() || '', liste = [];
    if (wort.length > 40) return liste;
    for (let i = 3; i <= wort.length - 4; i++)
      liste.push({ teile: [wort.slice(0, i) + '-', wort.slice(i), ...woerter], malus: 0.5 });
    return liste;
  }

  // „Erzieher/in“ → „erzieher“, „Physiotherapeut/in (Ausbildung)“ → „physiotherapeut“,
  // aber nichts bei „Makler/in (Handel)“ oder „Elektroniker/in - Prüffeld“
  function ohneZusatz(n) {
    const kern = n.replace(' (ausbildung)', '');
    return / - |\(/.test(kern) ? null : kern.split('/')[0].trim();
  }

  // Kleiner ist besser. „sicher“: Alle gesuchten Teile stehen am Anfang eines
  // Wortes. Nur solche Treffer werden ohne Auswahl übernommen.
  function bewerten(name, liste, eingabe) {
    const n = name.toLowerCase();
    let best = 99, sicher = false;
    for (const m of liste) {
      if (!m.teile.every(t => n.includes(t))) continue;
      const erstes = m.teile[0];
      const amWortanfang = t => new RegExp('(^|[\\s\\-/(,])' + regexSicher(t)).test(n);
      const vorn = m.teile.map(amWortanfang);
      // Ganzes Wort vor Wortanfang: „Chirurg“ meint nicht „Chirurgiemechaniker/in“
      let r = n.startsWith(erstes) ? (/[a-zäöüß]/.test(n[erstes.length] || '') ? 0.5 : 0) : vorn[0] ? 1 : 2;
      // Weitere Teile mitten im Wort zählen weniger: Bei „Bauingenieur“ soll
      // „Ingenieur/in - Bau“ vor „Ingenieur/in - Fahrzeugbau“ stehen
      if (!vorn.slice(1).every(Boolean)) r += 0.3;
      // Der Beruf ohne Zusatz zuerst: „Erzieher/in“ vor „Erzieher/in - Jugend…“.
      // Nicht bei Umgangssprache – dort gibt die Wortliste die Reihenfolge vor.
      if (r === 0 && m.teile.length === 1 && m.malus < 0.2 && ohneZusatz(n) === erstes) r = -1;
      // Spezialisierung, nach der niemand gefragt hat: „Teamleiter/in - Callcenter“
      // soll nicht vor „Gruppen-, Teamleiter/in“ stehen
      else if (m.teile.length === 1 && ohneZusatz(n) === null && !erstes.includes(' - ')) r += 0.25;
      if (n === erstes) r = -2;
      if (r + m.malus < best) { best = r + m.malus; sicher = vorn.every(Boolean); }
    }
    // Studiengänge, Sonderregelungen und Meistertitel nach hinten – außer
    // jemand sucht genau danach
    if (/\((grundständig|weiterführend|staatsexamen)/.test(n)) best += 3;
    if (/^fachpraktiker|§/.test(n)) best += 2.5;
    if (/bachelor professional|master professional|\(weiterbildung\)/.test(n) && !/meister|techniker|wirt/.test(eingabe)) best += 1.5;
    return { _rang: best, _sicher: sicher };
  }

  // Fast die Hälfte der Berufe steht mehrfach in der Tabelle, jedes Mal mit
  // einer anderen Gruppe: „Bäcker/in“ als Ausbildungsberuf, Weiterbildung und
  // Studium. Dann stimmt keine Angabe sicher – also zeigen wir keine, statt
  // zufällig „Studium“ neben den Bäcker zu schreiben.
  function zusammenfassen(zeilen) {
    const jeName = new Map();
    for (const z of zeilen || []) {
      const b = jeName.get(z.name);
      if (!b) jeName.set(z.name, { ...z });
      else if (b.berufsgruppe !== z.berufsgruppe) b.berufsgruppe = '';
    }
    return [...jeName.values()];
  }

  // Sucht Berufe. Liefert höchstens „max“ Treffer, der beste zuerst.
  // Wirft einen Fehler, wenn die Datenbank nicht erreichbar ist – sonst sähe
  // ein Funkloch aus wie „Beruf gibt es nicht“.
  async function suchen(sb, eingabe, max = 15) {
    const liste = muster(eingabe);
    if (!liste.length) return [];

    // % _ und \ sind Platzhalter der Datenbank, * macht PostgREST zu %
    const sicher = s => s.replace(/[*]/g, '').replace(/[\\%_]/g, '\\$&');
    const abfrage = () => sb.from('berufe').select('name, berufsgruppe, dkz_id');
    const abfragen = [];
    for (const m of liste) {
      const teile = m.teile.map(sicher).filter(Boolean);
      if (!teile.length) continue;
      if (teile.length === 1) {
        abfragen.push(abfrage().ilike('name_lower', teile[0] + '%').limit(80));
        // Sehr kurze Begriffe („it“) nur am Wortanfang suchen
        abfragen.push(abfrage().ilike('name_lower', (teile[0].length <= 3 ? '% ' : '%') + teile[0] + '%').limit(80));
      } else {
        abfragen.push(teile.reduce((q, t) => q.ilike('name_lower', '%' + t + '%'), abfrage()).limit(80));
      }
    }

    const antworten = await Promise.all(abfragen);
    if (antworten.every(a => a.error)) throw new Error('Suche nicht erreichbar');

    const treffer = ordnen(antworten.flatMap(a => a.data || []), liste, eingabe);
    if (treffer.length) return treffer.slice(0, max);

    // Nichts dabei: letzter Versuch mit getrennten Wörtern, in einer Abfrage
    const teilungen = getrennt(eingabe);
    if (!teilungen.length) return [];
    const oder = teilungen
      .map(m => 'and(' + m.teile.map(t => 'name_lower.ilike.*' + t + '*').join(',') + ')').join(',');
    const { data } = await abfrage().or(oder).limit(80);
    const letzte = ordnen(data, teilungen, eingabe);
    // „Klavierbauer“: „… - Klavierbau“ vor „… - Cembalobau“
    const wort = teilungen[0].teile[0].slice(0, -1) + teilungen[0].teile[1];
    const gleich = b => { let i = wort.length; while (i > 3 && !b.name.toLowerCase().includes(wort.slice(0, i))) i--; return i; };
    return letzte.sort((a, b) => Math.round((a._rang - b._rang) * 10) || gleich(b) - gleich(a)).slice(0, max);
  }

  // Der beste Treffer zuerst
  function ordnen(zeilen, liste, eingabe) {
    const treffer = zusammenfassen(zeilen)
      .map(b => ({ ...b, ...bewerten(b.name, liste, String(eingabe).toLowerCase()) }));
    // „Journalist/in“ und „Journalist/in (Ausbildung)“ sind derselbe Beruf
    const namen = new Set(treffer.map(b => b.name));
    for (const b of treffer) if (/ \(Ausbildung\)$/.test(b.name) && namen.has(b.name.slice(0, -13))) b._rang += 1.2;
    return treffer
      .filter(b => b._rang < 90)
      .sort((a, b) => a._rang - b._rang
        || haeufigkeit(a.name.toLowerCase()) - haeufigkeit(b.name.toLowerCase())
        || a.name.length - b.name.length);
  }

  // Ist klar, welcher Beruf gemeint ist? Dann muss niemand mehr auswählen.
  function eindeutig(treffer, eingabe) {
    if (!treffer || !treffer.length) return null;
    const e = String(eingabe || '').toLowerCase().trim();
    const genau = treffer.find(b => b.name.toLowerCase() === e);
    if (genau) return genau;
    const [erster, zweiter] = treffer;
    if (!erster._sicher) return null;
    // Der einzige – oder er passt deutlich besser als alle anderen
    return !zweiter || (erster._rang < 1 && zweiter._rang - erster._rang > 0.95) ? erster : null;
  }

  // Der beste Treffer, sofern er wirklich zum Begriff passt
  const passend = treffer => treffer[0] && treffer[0]._sicher && treffer[0]._rang < 0.8 ? treffer[0] : null;

  // ════════════════════════════════════════
  // SUCHFELD MIT VORSCHLAGSLISTE
  // Eine Bedienung für alle Felder: Tippen zeigt Vorschläge, die Pfeiltasten
  // wandern durch die Liste, Enter oder der Suchknopf übernehmen.
  //
  //   eingabe, liste    die beiden Elemente (gemeinsames Elternelement!)
  //   db                Datenbank-Zugriff
  //   gewaehlt(beruf)   ein Beruf steht fest
  //   ersatz(text, nochAktuell)  optional: hilft weiter, wenn nichts gefunden
  //                     wurde → { hinweis, beruf } oder null
  //   gesucht(text, n)  optional: Suchprotokoll
  //   nichts            Text, wenn auch der Ersatz nichts findet
  //   klasse            CSS-Klasse der offenen Liste
  // ════════════════════════════════════════
  let nummerListe = 0;

  function feld({ eingabe, liste, db, gewaehlt, ersatz, gesucht, max = 10, klasse = 'open',
    nichts = 'Dazu finden wir keinen Beruf. Versuch es mit einem allgemeineren Begriff.' }) {

    const huelle = eingabe.parentElement;
    const kennung = liste.id || (liste.id = 'berufsliste-' + (++nummerListe));
    let uhr = null, lauf = 0, aktiv = -1;
    let ergebnis = { text: '', treffer: [] };
    let uebernommen = '';      // Text, der aus der Liste stammt – dann nicht wieder aufklappen

    for (const [k, v] of Object.entries({
      role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': kennung,
      autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '120'
    })) eingabe.setAttribute(k, v);
    liste.setAttribute('role', 'listbox');

    const text = () => eingabe.value.trim();
    const offen = () => liste.classList.contains(klasse);

    function oeffnen() {
      liste.classList.add(klasse);
      eingabe.setAttribute('aria-expanded', 'true');
    }

    function schliessen() {
      clearTimeout(uhr);
      lauf++;                  // laufende Suche darf die Liste nicht wieder öffnen
      liste.classList.remove(klasse);
      eingabe.setAttribute('aria-expanded', 'false');
      markieren(-1);
    }

    function markieren(nr) {
      const zeilen = [...liste.querySelectorAll('[role="option"]')];
      aktiv = nr < 0 || !zeilen.length ? -1 : Math.min(nr, zeilen.length - 1);
      zeilen.forEach((z, i) => {
        z.classList.toggle('aktiv', i === aktiv);
        z.setAttribute('aria-selected', String(i === aktiv));
      });
      if (aktiv >= 0) {
        const z = zeilen[aktiv];
        eingabe.setAttribute('aria-activedescendant', z.id);
        // Nur in der Liste scrollen, nicht die ganze Seite
        const unten = z.offsetTop + z.offsetHeight - liste.clientHeight;
        if (z.offsetTop < liste.scrollTop) liste.scrollTop = z.offsetTop;
        else if (unten > liste.scrollTop) liste.scrollTop = unten;
      } else eingabe.removeAttribute('aria-activedescendant');
    }

    function hinweiszeile(inhalt, fuss) {
      const z = document.createElement('div');
      z.className = 'such-hinweis' + (fuss ? ' such-hinweis-fuss' : '');
      z.textContent = inhalt;
      return z;
    }

    function berufzeile(b, i) {
      const z = document.createElement('div');
      z.className = 'search-item';
      z.id = kennung + '-' + i;
      z.setAttribute('role', 'option');
      z.setAttribute('aria-selected', 'false');
      const name = document.createElement('span');
      name.textContent = b.name;
      z.append(name);
      if (b.berufsgruppe && b.berufsgruppe !== 'Beruf') {
        const art = document.createElement('span');
        art.className = 'tag';
        art.textContent = b.berufsgruppe;
        z.append(art);
      }
      z.addEventListener('click', () => waehlen(b));
      return z;
    }

    // Antippen darf dem Feld nicht den Fokus nehmen – sonst klappt am Handy
    // die Tastatur zu, und die Seite springt unter dem Finger weg.
    liste.addEventListener('mousedown', e => e.preventDefault());

    function zeigen({ kopf, treffer = [], fuss }) {
      liste.replaceChildren();
      if (kopf) liste.append(hinweiszeile(kopf));
      treffer.forEach((b, i) => liste.append(berufzeile(b, i)));
      if (fuss) liste.append(hinweiszeile(fuss, true));
      liste.scrollTop = 0;
      markieren(-1);
      oeffnen();
    }

    function waehlen(b) {
      uebernommen = b.name;
      eingabe.value = b.name;
      ergebnis = { text: b.name, treffer: [b] };
      schliessen();
      gewaehlt(b);
    }

    // Sucht und zeigt das Ergebnis. Liefert die Treffer – oder null, wenn
    // inzwischen weitergetippt wurde oder die Suche nicht erreichbar war.
    async function suche(t) {
      clearTimeout(uhr);
      const nr = ++lauf;
      const nochAktuell = () => nr === lauf;
      // Nur bei leerer Liste „läuft“ zeigen, sonst flackert sie bei jedem Buchstaben
      const warten = setTimeout(() => {
        if (nochAktuell() && !offen()) zeigen({ kopf: 'Suche läuft …' });
      }, 350);
      try {
        const treffer = await suchen(db, t, max);
        if (!nochAktuell()) return null;
        if (gesucht) gesucht(t, treffer.length);
        if (treffer.length) {
          ergebnis = { text: t, treffer };
          zeigen({ treffer });
          return treffer;
        }
        const e = ersatz ? await ersatz(t, nochAktuell) : null;
        if (!nochAktuell()) return null;
        ergebnis = { text: t, treffer: e && e.beruf ? [e.beruf] : [], vorschlag: true };
        zeigen(e && e.beruf
          ? { kopf: e.hinweis, treffer: [e.beruf], fuss: 'Passt nicht? Versuch es mit einem allgemeineren Begriff.' }
          : { kopf: nichts });
        return ergebnis.treffer;
      } catch {
        if (nochAktuell()) zeigen({ kopf: 'Die Suche ist gerade nicht erreichbar. Bitte versuch es gleich nochmal.' });
        return null;
      } finally { clearTimeout(warten); }
    }

    // Enter oder Suchknopf: Eindeutiges sofort öffnen, sonst zur Auswahl
    // bitten. Der erste Eintrag ist dann markiert, ein zweites Enter nimmt ihn.
    async function abschicken() {
      const t = text();
      if (t.length < 2) { eingabe.focus(); return; }
      if (offen() && aktiv >= 0 && ergebnis.treffer[aktiv]) { waehlen(ergebnis.treffer[aktiv]); return; }
      const treffer = ergebnis.text === t ? ergebnis.treffer : await suche(t);
      if (!treffer) return;
      const klar = ergebnis.vorschlag ? null : eindeutig(treffer, t);
      if (klar) { waehlen(klar); return; }
      if (!treffer.length) { oeffnen(); return; }
      if (!ergebnis.vorschlag) zeigen({ kopf: 'Welcher Beruf passt am besten?', treffer });
      oeffnen();
      markieren(0);
      // Am Handy die Tastatur wegnehmen, sie verdeckt sonst die halbe Liste
      if (fingerbedienung()) {
        eingabe.blur();
        huelle.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    }

    // Bringt den getippten Text ohne Auswahl auf einen amtlichen Beruf.
    // Liefert null, wenn nichts oder zu viel passt.
    async function aufloesen({ notfallsErster = false } = {}) {
      const t = text();
      if (t.length < 2) return null;
      const treffer = ergebnis.text === t && !ergebnis.vorschlag ? ergebnis.treffer : await suchen(db, t, max);
      return eindeutig(treffer, t) || (notfallsErster && treffer[0]) || null;
    }

    eingabe.addEventListener('input', () => {
      uebernommen = '';
      clearTimeout(uhr);
      const t = text();
      if (t.length < 2) { schliessen(); return; }
      uhr = setTimeout(() => suche(t), 250);
    });

    eingabe.addEventListener('keydown', e => {
      if (e.isComposing) return;
      if (e.key === 'Enter') { e.preventDefault(); abschicken(); }
      else if (e.key === 'Escape' && offen()) { e.preventDefault(); schliessen(); }
      else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && offen()) {
        e.preventDefault();
        const n = liste.querySelectorAll('[role="option"]').length;
        if (n) markieren(e.key === 'ArrowDown' ? (aktiv + 1) % n : (aktiv - 1 + n) % n);
      }
    });

    // Zurück im Feld: dieselbe Liste wieder zeigen
    const wiederOeffnen = () => {
      const t = text();
      if (!offen() && t.length >= 2 && t !== uebernommen && t === ergebnis.text) oeffnen();
    };
    eingabe.addEventListener('focus', wiederOeffnen);
    eingabe.addEventListener('click', wiederOeffnen);

    // Am Handy das Feld nach oben holen, sobald die Tastatur da ist – sonst
    // liegen die Vorschläge dahinter
    const fingerbedienung = () => window.matchMedia('(pointer: coarse)').matches;
    eingabe.addEventListener('focus', () => {
      if (fingerbedienung()) setTimeout(() => {
        if (document.activeElement === eingabe) huelle.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }, 350);
    });

    // Schließen beim Tippen daneben oder beim Weiterspringen mit Tab. Bewusst
    // nicht bei jedem Verlassen des Feldes: Wer am Handy die Tastatur
    // zuklappt, will die Liste besser sehen und nicht verlieren.
    document.addEventListener('pointerdown', e => { if (offen() && !huelle.contains(e.target)) schliessen(); });
    huelle.addEventListener('focusout', e => {
      if (e.relatedTarget && !huelle.contains(e.relatedTarget)) schliessen();
    });

    return { abschicken, aufloesen, schliessen, setzen: name => { uebernommen = name; ergebnis = { text: '', treffer: [] }; } };
  }

  return { suchen, eindeutig, passend, muster, zusammenfassen, feld };
})();
