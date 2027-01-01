/** Age in full years today, for a birth date like 2016-05-14 */
export function getAge(birthDate: string) {
    // Read the parts directly: new Date('2016-05-14') is the day before in time zones west of UTC
    const [year, month, day] = birthDate.slice(0, 10).split('-').map(Number);
    const today = new Date();
    const hadBirthday = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
    return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}
