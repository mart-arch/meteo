import unittest
from unittest.mock import patch
from datetime import date, datetime, timedelta, timezone
import weather as w


class ForecastTests(unittest.TestCase):
    def test_mixed(self):
        rain = ({1:[2.0],2:[2.3]},1,True)
        snow = ({1:[1.0],2:[1.8]},1,True)
        self.assertEqual(w.convert("rain",rain,0,2),0.3)
        self.assertEqual(w.convert("snow",snow,0,2),0.8)
        self.assertEqual(w.convert("snow",(snow[0],1,False),0,2),1.8)
        self.assertIsNone(w.convert("rain",rain,0,3))

    def test_units(self):
        for name,raw,scale,result in [("temp",270.15,1,-3),("low",.9,1,90),("mid",60,.01,60)]:
            self.assertEqual(w.convert(name,({1:[raw]},scale,False),0,1),result)

    def test_weekly(self):
        dates=[(date(2024,2,12)+timedelta(days=i)).isoformat() for i in range(42)]
        data=dict(time=dates,temperature_2m_mean_member01=[2]*42,
                  temperature_2m_mean_member02=[4]*42,precipitation_sum=[3]*42)
        with patch.object(w,"api",return_value=data),patch.object(w,"normal",return_value={d[5:]:[1,2] for d in dates}):
            weeks=w.weekly("Brno","example")
            self.assertEqual(len(weeks),6)
            self.assertEqual(weeks[2],["2024-02-26","2024-03-03",3,1,21,14])

    def test_latest_complete(self):
        listing=" ".join("ALADCZ1K4opendata_2026030100_"+f+".grb.bz2" for f in w.FIELDS.values())
        with patch.object(w,"fetch",side_effect=[b"",listing.encode()]):
            run,url=w.newest(datetime(2026,3,1,7,tzinfo=timezone.utc))
            self.assertEqual(run.hour,0)
            self.assertIn("/00/",url)


if __name__ == "__main__":
    unittest.main()
