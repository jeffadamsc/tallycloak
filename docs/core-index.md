# Comparison with the core source indexes

This is a name comparison against the Archives of Nethys book indexes on December 21, 2026. It identifies gaps the [local review queue](rules-gaps.md) cannot find on its own. A match means the name appears in the catalog or corresponding profile list. It does not certify that the rule works. An unmatched name may indicate a missing option, an alias, a bundled item or a record stored in another category.

## How to read the results

- The source column counts positions in each heading on the linked book page. Local matches count each source position once even if multiple local rows have the same name. Do not sum groups to count distinct rules.
- The comparison used the 3,700 rows from `npm run rules:gaps`. It normalized case, whitespace, Unicode forms and apostrophes. Ancestries include versatile heritage records. Archetype names use the local dedication label. The feat comparison includes class, ancestry, skill, general, mythic and archetype feats. Equipment names also match the base name of an item graded minor, lesser, moderate, greater, major or true.
- The two player books list 630 spell entries between them. Only 184 matched local spell names. The difference of 446 is a concrete scope gap in addition to any incomplete handling within a match. Player Core 2 also lists 13 rituals beyond the 19 Player Core profiles.
- The Player Core 2 feat heading is available, but the source response omitted the long list of individual entries. Its 1,002 entries remain unmeasured here. GM Core hazards, item curses, relic gifts, languages, planes and vehicle records require separate verification. The vehicle tracker accepts stat blocks that players enter.
- This review does not enumerate every chapter, printing, erratum, or supplement. Treat this as a dated snapshot. The external index can change order and cardinality.

## [Player Core](https://2e.aonprd.com/Sources.aspx?ID=216)

| Index heading | Source positions | Name matches | Unmatched |
| --- | ---: | ---: | ---: |
| Ancestries | 12 | 12 | 0 |
| Ancestry Heritages | 49 | 48 | 1 |
| Backgrounds | 40 | 39 | 1 |
| Classes | 8 | 8 | 0 |
| Archetypes | 8 | 8 | 0 |
| Armor | 13 | 12 | 1 |
| Shields | 4 | 4 | 0 |
| Weapons | 88 | 60 | 28 |
| Equipment | 79 | 26 | 53 |
| Feats | 853 | 365 | 488 |
| Spells | 472 | 181 | 291 |
| Rituals | 19 | 19 | 0 |
| Conditions | 42 | 42 | 0 |

## [Player Core 2](https://2e.aonprd.com/Sources.aspx?ID=227)

| Index heading | Source positions | Name matches | Unmatched |
| --- | ---: | ---: | ---: |
| Ancestries | 11 | 11 | 0 |
| Ancestry Heritages | 57 | 30 | 27 |
| Backgrounds | 24 | 16 | 8 |
| Classes | 8 | 8 | 0 |
| Archetypes | 43 | 18 | 25 |
| Weapons | 16 | 0 | 16 |
| Equipment | 172 | 7 | 165 |
| Feats | 1,002 | Unmeasured | Unmeasured |
| Spells | 158 | 3 | 155 |
| Rituals | 13 | 0 | 13 |

## [GM Core](https://2e.aonprd.com/Sources.aspx?ID=218)

| Index heading | Source positions | Name matches | Unmatched |
| --- | ---: | ---: | ---: |
| Equipment | 347 | 17 | 330 |
| Curses | 16 | 14 | 2 |
| Diseases | 14 | 14 | 0 |

## Unmatched source positions

Count from 1 within the corresponding heading on the dated source page. Ranges include both endpoints. Start with the missing spell and ritual records, then review name aliases for equipment before adding duplicate items.

### [Player Core index](https://2e.aonprd.com/Sources.aspx?ID=216)

- **Ancestry Heritages** · 30
- **Backgrounds** · 33
- **Armor** · 13
- **Weapons** · 1, 6–8, 10, 16–18, 20–21, 24–25, 32, 35, 48–49, 54, 57–59, 64, 74, 77, 79–80, 82, 87–88
- **Equipment** · 6, 9, 12–14, 18–19, 21–22, 24–25, 27–28, 30, 32, 34–43, 45–50, 52–56, 58–65, 67–71, 73–74, 76, 78
- **Feats** · 2–6, 8–11, 13–15, 17–22, 25, 27–29, 31, 34, 37–40, 42–43, 46–47, 49–51, 53–56, 59, 61–62, 65, 67, 69–72, 74, 76, 79–80, 82–85, 87–88, 90, 94, 96, 98–100, 104, 106–110, 113, 118–120, 122–123, 125, 129–130, 133, 135–136, 140, 143, 147, 152–154, 156, 158–160, 163–167, 169–175, 177–178, 180–181, 183, 186–188, 190, 192–193, 195, 197, 199–201, 206–207, 209, 212–213, 215, 217–221, 224, 226–228, 231–235, 237, 241, 243–246, 248–253, 256–257, 263, 267, 269–271, 274, 276, 279, 281–284, 287, 290–291, 293–296, 301, 303, 305–306, 309, 316–318, 320, 322, 326–333, 337, 341, 343, 348, 350, 352–354, 356, 358, 361, 363–370, 372–373, 375–382, 384, 386–388, 390–396, 398, 401–402, 411–412, 414–416, 419, 422–423, 428–429, 433, 436, 439–441, 444–446, 449, 451–455, 460–461, 465–468, 470–474, 476, 479–480, 486–487, 489, 493–495, 499–501, 503, 505, 507–509, 512, 516, 518, 520–521, 525, 528, 530–535, 537, 540–541, 544–545, 549, 551–554, 556, 559–560, 562, 564–567, 573, 575, 577, 579–580, 582, 594–596, 599, 601–607, 609, 611–615, 618–622, 624, 626–627, 634–635, 637–638, 642–644, 647–649, 654–655, 657, 659–664, 666–672, 674, 676–677, 679–680, 682–683, 686–688, 690, 692–693, 696–699, 701–702, 704–706, 708–713, 715–716, 719, 721–730, 733, 736–739, 741, 744, 748–753, 755, 757, 760–764, 766–767, 772–774, 776–779, 781, 783–784, 786–792, 797, 802–805, 807–808, 810–811, 813, 815, 817, 819–820, 822–823, 825, 827, 829–836, 840–841, 843, 847–849, 852–853
- **Spells** · 3–7, 9–16, 21, 26–28, 31, 34, 39–43, 45, 47–48, 50–52, 54, 56–63, 65–66, 68, 70, 72–78, 80–84, 86–87, 90–91, 98–100, 102, 105, 107–108, 110, 112–114, 118–119, 121–125, 128, 130–132, 134, 138–139, 141, 146, 148, 150–151, 154–157, 159–160, 162, 168, 172–174, 176, 178–179, 182–184, 187, 190, 197–198, 201, 203–204, 206, 208, 210–211, 214–215, 218–234, 236, 239–243, 249, 252, 254–256, 258–260, 262–266, 268–275, 277, 283–288, 290–291, 293, 295–302, 304–306, 308–310, 313, 315–316, 320–322, 326, 328–329, 331–332, 334, 336–341, 343–345, 349, 351–352, 354–356, 359–361, 363–364, 367, 369–372, 374–375, 378, 380–387, 389–391, 393–397, 400, 402, 405–409, 411–414, 416, 418–422, 424–425, 429–431, 433–435, 438–445, 447–448, 453, 456, 459, 461, 463–469, 471–472

### [Player Core 2 index](https://2e.aonprd.com/Sources.aspx?ID=227)

- **Ancestry Heritages** · 1–3, 6–7, 10–11, 13, 22, 24, 26–29, 32–33, 36–38, 43, 46–47, 50–51, 53, 55, 57
- **Backgrounds** · 1, 4, 7, 9–11, 16, 18
- **Archetypes** · 3, 5, 10, 12, 14–20, 22, 29–36, 39–43
- **Weapons** · 1–16
- **Equipment** · 1, 3–4, 8–23, 25–54, 56–68, 70–172
- **Spells** · 1–101, 104–146, 148–158
- **Rituals** · 1–13

### [GM Core index](https://2e.aonprd.com/Sources.aspx?ID=218)

- **Equipment** · 1, 3–8, 10–12, 14–15, 17–65, 67–100, 102–120, 122–128, 130–148, 150–152, 154–242, 244–259, 261–265, 267–280, 282–297, 299–307, 309–313, 315–347
- **Curses** · 1, 9
