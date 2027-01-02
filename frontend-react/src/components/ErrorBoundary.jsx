import { Component } from 'react'
import BrandMark from './BrandMark'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info)
  }

  handleReload = () => {
    window.location.reload()
  }

  handleHome = () => {
    this.setState({ hasError: false })
    window.location.assign('/dashboard')
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center px-4">
          <div className="max-w-md w-full bg-white border border-[#E4E7EC] rounded-2xl p-8 text-center shadow-sm">
            <div className="flex justify-center mb-5">
              <BrandMark size="sm" />
            </div>
            <h1 className="text-xl font-semibold text-[#172B26] tracking-tight mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-[#667085] mb-6">
              An unexpected display error occurred. Your financial records are safe. Please reload the page or return to your dashboard.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2.5 bg-[#047857] hover:bg-[#064E3B] text-white font-semibold text-sm rounded-lg transition-colors cursor-pointer"
              >
                Reload page
              </button>
              <button
                type="button"
                onClick={this.handleHome}
                className="px-4 py-2.5 border border-[#E4E7EC] bg-white text-[#172B26] hover:bg-[#F6F8FA] font-medium text-sm rounded-lg transition-colors cursor-pointer"
              >
                Dashboard
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
