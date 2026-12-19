# Deneme imza anahtarı

`deneme-anahtari.p12` (şifre: `ders-deneme`, takma ad: `ders`) Ders Verimi'nin APK'larını imzalar. Gizli değildir.
Her sürüm aynı anahtarla imzalandığı için yeni sürüm eskisinin üstüne kurulur, dersler ve kartlar silinmez.
Bu dosya silinir ya da değiştirilirse yeni APK eskisinin üstüne kurulamaz; bu yüzden depoda saklanır.

Sertifikanın SHA-256 parmak izi:
`F5:34:9D:A9:F7:F7:46:C8:2C:5D:38:6D:67:5B:10:52:0D:2F:80:FD:85:DF:13:EE:65:AB:8A:67:51:F1:04:94`

Aynı parmak izi `parmak-izi.txt` dosyasında da durur; GitHub'daki derleme her APK'nın bu anahtarla imzalandığını
`apksigner` ile denetler, tutmazsa derleme durur. Bilgisayarsız denetim için: `python3 test/imza_dogrula.py PAKET.apk`.

Google Play'e yüklenecek paket bu anahtarla değil, ayrı tutulan gizli bir yükleme anahtarıyla imzalanacak. O anahtar bu depoya konmaz.
