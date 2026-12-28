-- More natural English for eight of the names.
update public.smoking_zones z
set title_en = n.title_en
from (values
  ('농수산물 도매시장 흡연구역', 'Agricultural and Marine Products Wholesale Market smoking area'),
  ('수락휴양림 흡연구역', 'Surak Recreational Forest smoking area'),
  ('교직원공제회관 앞 흡연구역', 'Smoking area in front of the Korean Teachers'' Credit Union building'),
  ('LS용산타워 앞 보도 흡연구역', 'Smoking area on the sidewalk in front of LS Yongsan Tower'),
  ('신용산지하차도 옆 흡연구역', 'Smoking area beside Sinyongsan Underpass'),
  ('용산전자상가 공영주차장 옆 흡연구역', 'Smoking area beside the Yongsan Electronics Market public parking lot'),
  ('명동 하나플레이파크 옆 흡연구역', 'Smoking area beside Hana Play Park, Myeong-dong'),
  ('장교빌딩 앞 흡연구역', 'Smoking area in front of Janggyo Building')
) as n (title, title_en)
where z.title = n.title and z.created_by is null and z.status = 'open';
