import unittest
from unittest.mock import patch
from datetime import datetime,timezone
from tempfile import TemporaryDirectory
from pathlib import Path
import numpy as np
from places import parse
import weather as w


class Catalogue(unittest.TestCase):
    def test_duplicates(self):
        points=parse('obec;okres;obec_kod;lat;lon\nLhota;Zlín;1;49;17\nLhota;Kladno;2;50;14'.encode())
        self.assertEqual(points['Lhota · Kladno'],[50,14])
        self.assertEqual(points['Lhota · Zlín'],[49,17])

    def test_grid(self):
        run=datetime(2026,1,1,tzinfo=timezone.utc)
        cities={str(i):[49,16] for i in range(6300)}
        def field(url,start,key,grids):
            return {h:np.arange(6300,dtype=np.float32)+h for h in range(73)},1,True
        with TemporaryDirectory() as tmp, patch.object(w,'CACHE',Path(tmp)),patch.object(w,'CITIES',cities),patch.object(w,'newest',return_value=(run,'test')),patch.object(w,'decode',side_effect=field):
            w.aladin(run)
            _,rows=w.forecast('6012')
            self.assertEqual(len(rows),73)
            self.assertEqual(rows[15]['wind'],6027)
            self.assertEqual(rows[12]['snow'],1)
            self.assertIsNone(rows[0]['rain'])
