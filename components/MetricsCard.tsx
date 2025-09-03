interface MetricsCardProps {
  title: string
  value: string | number
  change?: string
  icon: React.ReactNode
  color?: string
}

export default function MetricsCard({ title, value, change, icon, color = 'blue' }: MetricsCardProps) {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    purple: 'bg-purple-100 text-purple-600',
    orange: 'bg-orange-100 text-orange-600'
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center">
        <div className={`p-2 rounded-lg ${colorClasses[color as keyof typeof colorClasses]}`}>
          {icon}
        </div>
        <div className="ml-4 flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <div className="flex items-center">
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            {change && (
              <span className="ml-2 text-sm text-green-600">+{change}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}