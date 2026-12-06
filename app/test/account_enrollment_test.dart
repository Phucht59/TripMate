import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/app/account_enrollment.dart';

void main() {
  test('display names are trimmed, normalized and UTF-8 bounded', () {
    expect(AccountEnrollment.validateName('  Trần   Hạnh  '), 'Trần Hạnh');
    expect(AccountEnrollment.validateName('   '), isNull);
    expect(AccountEnrollment.validateName('a\nB'), 'a B');
    expect(
      AccountEnrollment.validateName(List.filled(31, '🙂').join()),
      isNull,
    );
  });

  test('handles are lowercased, unique-key ready and strictly shaped', () {
    expect(AccountEnrollment.validateHandle('  Hanh-Tran  '), 'hanh-tran');
    expect(AccountEnrollment.validateHandle('ab'), isNull);
    expect(AccountEnrollment.validateHandle('-hanh'), isNull);
    expect(AccountEnrollment.validateHandle('hanh-'), isNull);
    expect(AccountEnrollment.validateHandle('hanh_tran'), isNull);
    expect(
      AccountEnrollment.validateHandle(List.filled(49, 'h').join()),
      isNull,
    );
  });
}
