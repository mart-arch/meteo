import unittest
from unittest.mock import patch
from datetime import date, datetime, timedelta, timezone
import weather as w


class ForecastTests(unittest.TestCase):
    def test_units_and_mixed(self):
        def sample(key):
            rows={h:[0] for h in range(73)}
            rows[1],rows[2] = [2.0],[{"rain":2.3,"snow":2.8,"temp":270.15,
                                      "low":.9,"mid":60}.get(key,0)]
            return rows,.01 if key=="mid" else 1,True
        data=w.pack({k:sample(k) for k in w.FIELDS},1)
        for key,val in dict(temp=-3,rain=.3,snow=.8,low=90,mid=60).items():
            self.assertAlmostEqual(float(data[0,list(w.FIELDS).index(key),2]),val,places=3)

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
