# Piano 11 · Nguồn âm thanh và điều kiện sử dụng

Đây là bản dựng lại cho trình duyệt, không phải bản sao của bộ render ngoại tuyến cũ. 11 cấu hình dùng 4 ngân hàng mẫu. Giữ tệp này, các thông báo tác quyền và giấy phép đi cùng bộ tiếng khi đưa lên GitHub Pages. Không có liên hệ tài trợ hoặc chứng thực từ các tác giả hay hãng đàn.

## 01–02 · Salamander Grand Piano v3 · Yamaha C5

- Thu âm: Alexander Holm (axeldenstore). Nguồn: [FreePats – Salamander Grand Piano](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html), [SF2 V3+20200602](https://freepats.zenvoid.org/Piano/SalamanderGrandPiano/SalamanderGrandPiano-SF2-V3%2B20200602.tar.xz). Giấy phép [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Cấu hình lên dây: Markus Fiedler; tham khảo bản SFZ do kinwie phục dựng trên [sfzinstruments](https://github.com/sfzinstruments/SalamanderGrandPiano), gồm [bảng chỉnh cao độ](https://github.com/sfzinstruments/SalamanderGrandPiano/blob/master/Data/tune_ret.txt). Bộ SF2 nguồn đã có các độ lệch này.
- Piano 11 chuyển 960 mẫu mono (480 cặp trái/phải, 30 vị trí thu × 16 lớp lực) thành SF3 nén Ogg Vorbis ở 48 kHz, không bỏ bớt lớp lực. Chương trình 0 hoàn tác các độ lệch để lấy cao độ thu tự nhiên; chương trình 1 giữ đủ 30 độ lệch. Bản SF2 này không chứa toàn bộ lớp tiếng cơ khí riêng của SFZ.

## 03–06 · Nice-Steinway-v3.8

- Nguồn: [SoundFonts 4U](https://sites.google.com/site/soundfonts4u/), dựa trên dự án Philharmonic của [Anthony Deaton](http://www.anthonydeaton.com/philharmonic.html) và mẫu đàn [University of Iowa](https://theremin.music.uiowa.edu/MISpiano.html). Bản lưu [Project Los Angeles / Tegridy Code 2025](https://huggingface.co/datasets/projectlosangeles/soundfonts4u), [tệp SF2](https://huggingface.co/datasets/projectlosangeles/soundfonts4u/blob/main/Nice-Steinway-v3.8.sf2).
- Tệp SF2 ghi **[CC BY-ND 3.0](https://creativecommons.org/licenses/by-nd/3.0/)**. Bộ sưu tập trên máy chủ lưu trữ ghi **[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)**. Hai thông báo không giống nhau. Piano 11 không thay đổi tệp SF2, mẫu, chương trình hoặc metadata: các phần ghép lại trùng SHA-256 của tệp gốc. Chương trình 0–3 lần lượt là Grand, Bright, Mellow và Dark. Xử lý âm sau khi phát không sửa ngân hàng.
- Để thận trọng, chỉ triển khai bộ này **phi thương mại**, giữ thông báo nguồn và không phát hành bản chỉnh sửa của ngân hàng Nice. Cần xác minh quyền riêng nếu định dùng thương mại hoặc chia sẻ một bản biến đổi. Không coi giấy phép của bộ sưu tập là quyền sửa bản gốc hoặc là giấy phép chung cho mọi tệp trong dự án.

## 07–10 · Iowa Steinway & Sons Model B

- [University of Iowa Electronic Music Studios · Musical Instrument Samples](https://theremin.music.uiowa.edu/MIS.html), Lawrence Fritts. [Phiên thu và danh mục mẫu](https://theremin.music.uiowa.edu/MISpiano.html): Evan Mazunik trình diễn, Michael Cash phụ trách kỹ thuật, tháng 11/2001; stereo 16-bit, 44,1 kHz. Trang MIS cho phép sử dụng các bản thu trong mọi dự án, không hạn chế.
- Tham khảo 4 cấu hình và đường lọc theo lực phím của [KaleidonKep99](https://github.com/KaleidonKep99/SFZ-piano-presets-set/tree/0be2fc00973ab0cd5c2c3c3b6a77caf09370a71c). [Tác giả cho phép dùng preset trong SoundFont riêng](https://github.com/KaleidonKep99/SFZ-piano-presets-set/blob/0be2fc00973ab0cd5c2c3c3b6a77caf09370a71c/README.md). Không kèm mẫu thương mại của Art Vista hoặc tuyên bố tái tạo bộ VST đó.
- Piano 11 dùng 260 tệp AIFF của Iowa: 87 pp, 85 mf, 88 ff. Đã căn đầu nốt, lọc ồn, cân bằng, làm mờ đuôi, hiệu chỉnh ánh xạ các mẫu lệch cao độ và dùng phím lân cận khi thiếu mẫu. Lưu ở SF3 Ogg Vorbis. Giới hạn lọc được điều chỉnh theo vùng phím để nốt cao đánh nhỏ không mất tiếng. 128 mức trong đường lọc không có nghĩa là 128 lần thu cho mỗi phím: MIDI dùng 1–127 để phát, 0 để nhả.
- Bốn chương trình chuyển thể: Echo Chamber (đuôi rộng và sẫm), No Hammers (làm dịu đầu nốt, không phải tách riêng búa đàn), Pianist POV (phối cảnh theo vị trí phím), Stereo Widening (nền stereo, mở rộng thêm khi phối).

## 11 · Yamaha Disklavier Pro · Zenph / FreePats

- Zenph Studios, Dr. Mikhail Krishtal và cộng sự, thu cho [OLPC](https://wiki.laptop.org/go/Sound_samples), bộ mẫu của Dr. Richard Boulanger / cSounds.com. Roberto, dự án FreePats, biên tập YDP Grand Piano ngày 04/08/2016. [Nguồn và giấy phép](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) · [gói SF2](https://freepats.zenvoid.org/Piano/YDP-GrandPiano/YDP-GrandPiano-SF2-20160804.tar.bz2) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Giữ toàn bộ 121 mẫu mono của bản FreePats và ánh xạ chương trình 0, chuyển thành SF3 Ogg Vorbis ở 44,1 kHz. Đây là bản khác cùng nguồn Zenph, không phải 166 tệp FLAC đã chọn riêng trong phiên dựng Dancing Falsehood cũ.

## Kiểm tra vận chuyển

- Mỗi tệp .part tối đa 18 MiB. Không nén lại, đổi tên hay bỏ riêng một phần. Trình duyệt ghép theo đúng thứ tự trong manifest.json. Trường size là số byte ngân hàng sau khi ghép, sha256 là mã kiểm tra SHA-256 của dữ liệu nhị phân sau khi ghép.
- SHA-256 của tệp Nice-Steinway-v3.8.sf2 gốc: f2912e65d02f7f65032451c65aa734e442054bb374cc641d4725e3dd107df77e.
- Mỗi bộ tiếng được nạp riêng. Bộ Nice khoảng 205 MiB; nên dùng Wi-Fi và thiết bị có đủ bộ nhớ. Xem [giới hạn GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) nếu mở cho nhiều người.
- Quyền đối với bài nhạc, MIDI và bản thu đầu ra cần được xem xét riêng; tài liệu này không cấp quyền đối với tác phẩm của bên thứ ba.
