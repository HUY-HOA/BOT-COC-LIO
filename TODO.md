# TODO — BOT-COC-LIO

## Theo dõi

- [ ] Kiểm tra trực tiếp danh sách slash command toàn cục của Discord sau lần đồng bộ; xác nhận chỉ còn `/coc`.
- [ ] Khi có yêu cầu mới, ghi rõ phạm vi, hành vi mong muốn và các chức năng `/coc` phải giữ nguyên trước khi sửa.
- [ ] Sau mỗi lần triển khai Cloudflare thành công, cập nhật phiên bản, Deployment ID, nội dung thay đổi và kết quả kiểm tra trong `CHANGELOG.md`.

## Nguyên tắc

- GitHub chỉ là bản sao lưu/tài liệu; không bật tự động deploy từ repo này.
- Không commit Secret values, bot token, API token, private key hoặc file cấu hình chứa bí mật.
- Không reset Durable Object, namespace hoặc dữ liệu theo dõi khi không có yêu cầu rõ ràng.
