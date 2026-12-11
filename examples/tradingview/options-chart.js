const chartOptions = {
    layout: {
        textColor: 'black',
        background: { type: 'solid', color: 'white' },
    },
    grid: {
        vertLines: { color: '#D6DCDE' },
        horzLines: { color: '#D6DCDE' },
    },
};
// highlight-next-line
const chart = createOptionsChart(document.getElementById('container'), chartOptions);

// Profit below zero is drawn in red, above zero in green.
const series = chart.addSeries(BaselineSeries, {
    baseValue: { type: 'price', price: 0 },
    topLineColor: 'rgba( 38, 166, 154, 1)',
    topFillColor1: 'rgba( 38, 166, 154, 0.28)',
    topFillColor2: 'rgba( 38, 166, 154, 0.05)',
    bottomLineColor: 'rgba( 239, 83, 80, 1)',
    bottomFillColor1: 'rgba( 239, 83, 80, 0.05)',
    bottomFillColor2: 'rgba( 239, 83, 80, 0.28)',
});
// highlight-next-line
series.setData(straddlePayoff({ strike: 100, premium: 8 }));

chart.timeScale().fitContent();

// Sample data: the profit of a long straddle at expiry, one point per
// underlying price. On an options chart, `time` holds that price.
function straddlePayoff({ strike, premium }) {
    const points = [];
    for (let price = 70; price <= 130; price += 0.5) {
        points.push({ time: price, value: Math.abs(price - strike) - premium });
    }
    return points;
}
