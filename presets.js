/* Shared by the UI and the offline audio worker. Gains are linear, EQ in dB. */
self.P11 = [
  ['Salamander Natural', 'salamander', 0, 'Yamaha C5', 'Cao độ thu tự nhiên, tiếng dây sáng và thoáng.', 1.7, 0.115,  0,  1.02, 0],
  ['Salamander Retuned','salamander', 1, 'Yamaha C5', 'Cùng bộ mẫu 16 lớp lực, hiệu chỉnh cao độ.', 1.7, 0.115, 0, 1.02, 0],
  ['Nice-Steinway Grand', 'nice', 0, 'Steinway B', 'Cân bằng, ấm và rõ ở trung âm.', 1.8, 0.12, 0, 1, 0],
  ['Nice-Steinway Bright','nice', 1, 'Steinway B', 'Phím sáng, nét và giàu chi tiết.', 1.6, 0.105, 0, 1, 0],
  ['Nice-Steinway Mellow','nice', 2, 'Steinway B', 'Dịu nhẹ cho những câu nhạc trữ tình.', 1.85, 0.12, 0, 1, 0],
  ['Nice-Steinway Dark',  'nice', 3, 'Steinway B', 'Màu tối, đằm ở quãng trầm.', 1.95, 0.13, 0, 1, 0],
  ['Echo Chamber', 'iowa', 0, 'Iowa · Steinway B', 'Không gian sâu, đuôi vang dài và tối.', 3.05, 0.225, -1.3, 1.15, 0],
  ['No Hammers', 'iowa', 1, 'Iowa · Steinway B', 'Làm mềm đầu nốt, giảm tiếng gõ phím.', 1.85, 0.122, -3.7, 0.95, 0],
  ['Pianist POV', 'iowa', 2, 'Iowa · Steinway B', 'Âm trầm bên trái, âm cao bên phải người chơi.', 1.55, 0.09, 0.7, 1.06, 0],
  ['Stereo Widening', 'iowa', 3, 'Iowa · Steinway B', 'Mở rộng trường âm hai bên trái và phải.', 1.95, 0.13, 0.3, 1.52, 0],
  ['Yamaha Disklavier Pro', 'zenph', 0, 'Zenph · FreePats', 'Trong, mềm và có độ bật nhẹ ở đầu nốt.', 1.82, 0.132, 0.45, 1.08, 0]
].map(([name,bank,program,family,description,decay,wet,treble,width,bass],i) =>
  ({id:i+1,number:String(i+1).padStart(2,'0'),name,bank,program,family,description,decay,wet,treble,width,bass}));
