const {parse,price,hours}=require('./data')
const assert=require('node:assert/strict')
const {serviceDetails}=require('./data')
assert.deepEqual(serviceDetails({posts:[{text:'Có massage không qua đêm'}]}).state,{massage:'yes',overnight:'no'})
assert.equal(serviceDetails({posts:[{text:'Có massage\nKhông massage'}]}).state.massage,'unknown')
const details=serviceDetails({posts:[{text:'Không có massage, qua đêm 1tr5\nGói 90 phút 700K',date:2},{text:'Có massage',date:1}]})
assert.deepEqual(details.state,{massage:'no',overnight:'yes'})
assert.deepEqual(details.rows.map(row=>row.rates),[[1500000],[700000]])
assert.deepEqual(serviceDetails({bioData:{bio:'Mát xa 500k / không qua đêm'}}).state,{massage:'yes',overnight:'no'})
assert.deepEqual(serviceDetails({result:{rows:[{text:'Có massage không?'}]}}).state,{massage:'unknown',overnight:'unknown'})
assert.equal(price('Giá 1,2tr'),1200000)
assert.equal(price('800K'),800000)
assert.equal(price('1.000.000đ'),1000000)
assert.equal(hours('14h - 2h'),'14:00 – 02:00')
assert.equal(hours('9:30 đến 23:45'),'09:30 – 23:45')
const items=parse({profiles:[{text:'Tên: Linh\n@testdemo',album:'1',photo:'2',date:3},{text:'',album:'1',photo:'3',date:2},{text:'@testdemo',date:1},{text:'@oneone @twotwo'}],reviews:[{text:'@Testdemo',date:1},{text:'',links:['https://t.me/testdemo'],date:2}]})
assert.equal(items.length,1)
assert.equal(items[0].name,'Linh')
assert.deepEqual(items[0].photos,['2','3'])
assert.deepEqual(items[0].reviews.map(m=>m.date),[2,1])
console.log('Parser tests passed')
const {schedule,prices}=require('./data')
assert.deepEqual(prices('800K / 1tr2 / 1,5 triệu / 2.000.000đ'),[800000,1200000,1500000,2000000])
const date=Date.parse('2026-12-21T13:00:00Z')
const slots=schedule([
 {text:'Ngày 22/12\nCòn trống 09h-11h, 14:30-16:00\nĐã đặt 18h-20h',date},
 {text:'Mai đã đặt 9h-11h',date:date+1000},
 {text:'Còn trống 12h-13h',date},
 {text:'Hôm nay giờ làm 08h-22h',date},
])
assert.deepEqual(slots.map(x=>[x.day,x.range,x.status]),[
 ['2026-12-22','09:00 – 11:00','taken'],
 ['2026-12-22','14:30 – 16:00','free'],
 ['2026-12-22','18:00 – 20:00','taken']
])
const merged=parse({profiles:[{text:'@demotest 600k',source:'A',date:1},{text:'@demotest 900K',source:'B',date:2}],reviews:[]})
assert.equal(merged.length,1)
assert.equal(merged[0].price,900000)
assert.equal(merged[0].posts.length,2)
console.log('Multi-source and schedule tests passed')
const {topicRows}=require('./data')
const board=topicRows({title:'Hoa',date:10},[
 {text:'',photo:'10',date:15},{text:'Liên hệ @hoa_test',date:11}
])
const [one]=parse({profiles:board,reviews:[],references:[
 {text:'@hoa_test 700k',date:9,source:'Hà Nội'},
 {text:'@unknown 900k',date:8,source:'Khác'}
]})
assert.equal(one.id,'hoa_test')
assert.equal(one.name,'Hoa')
assert.equal(one.price,700000)
assert.deepEqual(one.photos,['10'])
assert.deepEqual(topicRows({title:'Chung'},[{text:'@first_test @other_test'}]),[])
assert.equal(parse({profiles:[],reviews:[],references:[{text:'@other_test 900k'}]}).length,0)
console.log('Topic tests passed')

const {addReference}=require('./data')
const chatter='Ck 300 tưởng 300 k kakakakak'
const tariff='Massage Nuru Full : 1,5 triệu 70 phút'
assert.deepEqual(prices(chatter),[])
assert.deepEqual(prices('Giá 1m5, cọc 300k'),[1500000])
assert.deepEqual(prices('Cao 1m5, 1m65'),[])
assert.deepEqual(prices('Chuyển khoản 300k\n'+tariff),[1500000])
const [profile]=parse({profiles:topicRows({title:'Test'},[
 {text:'@demo_user',date:3},
 {text:chatter,date:2},
 {text:tariff,date:1}
]),reviews:[]})
assert.equal(profile.price,1500000)
assert.deepEqual(serviceDetails(profile).rows.map(row=>row.rates),[[1500000]])
addReference(profile,{text:'@demo_user 1m2',date:4,source:'A'})
assert.equal(profile.price,1200000)
addReference(profile,{text:'@demo_user 300k',date:3,source:'B'})
assert.equal(profile.price,1200000)
addReference(profile,{text:'@demo_user 1m5',date:5,source:'B'})
assert.equal(profile.price,1500000)
console.log('Price selection and payment chatter tests passed')

const [packages]=parse({profiles:topicRows({title:'Demo'},[
 {date:3,text:'Miếng này 50k 🤣🤣🤣'},
 {date:2,text:"Cast 1: 600k/1shot/40'\nCast2: 1200k/2shot/1h30\nĐêm : 3m/3shot/8h\nTele: @demo_user"},
 {date:1,text:'Chỗ để xe cách nhà 30m'}
]),reviews:[]})
assert.equal(packages.price,600000)
assert.deepEqual(packages.posts.map(post=>post.rates),[[],[600000,1200000,3000000],[]])
assert.deepEqual(serviceDetails(packages).rows.map(row=>row.rates),[[600000],[1200000],[3000000]])
assert.deepEqual(prices('Chỗ để xe cách nhà 30m'),[])
console.log('Topic replies and package prices passed')

const {isReview,collectReviews}=require('./data')
const rejected=[
 'Em chào các anh ! E tên Hạ Hương. Em nhận combo Nuru - Ship Không Cọc. Cast: 1 triệu/60p. Trải nghiệm tuyệt vời @demo_user',
 'Chào mừng Thanh Đạt đến với đại gia đình! Rất vui khi bạn đã tham gia cộng đồng của chúng tôi. Chúc bạn có những trải nghiệm vui vẻ',
 'Lời chào mỗi ngày. Mở cửa 12h trưa - 12h đêm. Em làm tại phòng riêng không ship. Em có các gói 30p 60p. Chúc các tình yêu của em có 1 trải nghiệm tuyệt vời',
 'Chúc mọi người có trải nghiệm tốt', 'Xin review @demo_user', 'Ai đã gặp @demo_user chưa?', 'Review @demo_user', '@demo_user', 'Trải nghiệm', 'Chào anh @demo_user',
 'Em nhận khách hôm nay @demo_user, cam kết đúng ảnh'
]
const accepted=[
 '@demo_user nghe danh thiên thần từ lâu mà giờ mới có cơ hội được hữu duyên với người đẹp. Mở cửa là đã đỡ ngay laptop rồi',
 'Nay bóc mù e mới mà ưng quá phải review ae ạ @demo_user. Ấn tượng nhất là e nhiệt tình, vui vẻ',
 '@demo_user Nghe e mới xuống qua gặp thử ko ngờ OK thế. Rv qua cho ae',
 'Review @demo_user không hài lòng', 'Mình vừa gặp @demo_user, không hài lòng', 'Đúng ảnh', 'Mình chấm 8/10'
]
for(const text of rejected)assert.equal(isReview(text),false,text)
for(const text of accepted)assert.equal(isReview(text),true,text)
const messages=[...rejected,...accepted].map((text,i)=>({text,groupId:'review',messageId:i+1,date:i}))
assert.equal(collectReviews(messages,messages).length,accepted.length)
console.log('Review classification tests passed')
